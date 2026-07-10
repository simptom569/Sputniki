import asyncio
from concurrent.futures import ProcessPoolExecutor
from datetime import datetime, timezone, timedelta

import cache.tle_cache as tle_cache
import cache.satcat_cache as satcat_cache
from cache.session_cache import get_session_satellites, refresh_session
from exceptions import SatelliteNotFound
from services.passes_calculator import calculate_passes

_executor: ProcessPoolExecutor | None = None


def init_executor() -> None:
    global _executor
    _executor = ProcessPoolExecutor()


def shutdown_executor() -> None:
    global _executor
    if _executor:
        _executor.shutdown(wait=False)
        _executor = None


def _calc_batch(sats: list[dict], lat: float, lon: float, start: datetime, end: datetime, step_seconds: int) -> list[dict]:
    results = []
    for sat in sats:
        line1 = sat.get("TLE_LINE1")
        line2 = sat.get("TLE_LINE2")
        if not line1 or not line2:
            continue
        passes = calculate_passes(line1, line2, lat, lon, start, end, step_seconds=step_seconds)
        if passes:
            results.append({
                "norad_id": sat.get("NORAD_CAT_ID"),
                "name": sat.get("OBJECT_NAME"),
                "passes": passes,
            })
    return results


async def get_passes(
    lat: float,
    lon: float,
    norad_id: str | None,
    from_dt: datetime | None,
    to_dt: datetime | None,
    session: bool,
    session_id: str | None,
) -> list:
    now = datetime.now(timezone.utc)

    # Гарантируем timezone-aware даты
    if from_dt and from_dt.tzinfo is None:
        from_dt = from_dt.replace(tzinfo=timezone.utc)
    if to_dt and to_dt.tzinfo is None:
        to_dt = to_dt.replace(tzinfo=timezone.utc)

    start = from_dt or now
    end = to_dt or (now + timedelta(hours=24))

    step_seconds = 15 if norad_id else 240

    if session and session_id:
        session_sats = await get_session_satellites(session_id)
        if session_sats:
            await refresh_session(session_id)
            satellites = session_sats
        else:
            satellites = await tle_cache.get_all()
    else:
        satellites = await tle_cache.get_all()

    if norad_id:
        satellites = [s for s in satellites if str(s.get("NORAD_CAT_ID")) == norad_id]
        if not satellites:
            raise SatelliteNotFound(f"Спутник {norad_id} не найден")
    elif not session:
        # Фильтрация по наклонению: если |lat| > inclination, спутник не пролетит над точкой
        satcat = await satcat_cache.get_all()
        inclination_map = {
            str(s["NORAD_CAT_ID"]): s.get("INCLINATION")
            for s in satcat
            if s.get("NORAD_CAT_ID") and s.get("INCLINATION") is not None
        }
        abs_lat = abs(lat)
        filtered = []
        for sat in satellites:
            inc = inclination_map.get(str(sat.get("NORAD_CAT_ID")))
            if inc is None or abs_lat <= inc:
                filtered.append(sat)
        satellites = filtered

    batch_size = 500
    batches = [satellites[i:i + batch_size] for i in range(0, len(satellites), batch_size)]

    loop = asyncio.get_event_loop()
    tasks = [
        loop.run_in_executor(_executor, _calc_batch, batch, lat, lon, start, end, step_seconds)
        for batch in batches
    ]
    batch_results = await asyncio.gather(*tasks)

    return [item for batch in batch_results for item in batch]
