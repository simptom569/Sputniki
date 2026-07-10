import cache.tle_cache as tle_cache
from cache.session_cache import get_session_satellites as _get_session_cache, refresh_session
from exceptions import SatelliteNotFound


async def get_satellites(search: str | None, limit: int, offset: int) -> dict:
    satellites = await tle_cache.get_all()

    if search:
        search_lower = search.lower()
        satellites = [s for s in satellites if search_lower in s.get("OBJECT_NAME", "").lower()]

    total = len(satellites)
    return {
        "total": total,
        "limit": limit,
        "offset": offset,
        "items": satellites[offset: offset + limit],
    }


async def get_session_satellites(session_id: str | None) -> list:
    if not session_id:
        return []
    satellites = await _get_session_cache(session_id)
    if not satellites:
        return []
    await refresh_session(session_id)
    return satellites


async def get_satellite_by_id(norad_id: str, session: bool, session_id: str | None) -> dict:
    if session and session_id:
        satellites = await _get_session_cache(session_id)
        if satellites:
            sat = next((s for s in satellites if str(s.get("NORAD_CAT_ID")) == norad_id), None)
            if sat:
                await refresh_session(session_id)
                return sat
        raise SatelliteNotFound(f"Спутник {norad_id} не найден в сессии")

    sat = await tle_cache.get_by_id(norad_id)
    if not sat:
        raise SatelliteNotFound(f"Спутник {norad_id} не найден")
    return sat
