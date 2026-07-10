import cache.satcat_cache as satcat_cache
import cache.tle_cache as tle_cache
from cache.session_cache import get_session_satellites
from exceptions import SatelliteNotFound


async def get_catalog(
    search: str | None,
    owner: str | None,
    orbit_type: str | None,
    object_type: str | None,
    min_apogee: int | None,
    max_apogee: int | None,
    active_only: bool,
    limit: int,
    offset: int,
    session: bool = False,
    session_id: str | None = None,
    tle_only: bool = False,
) -> dict:
    items = await satcat_cache.get_all()

    # Только спутники с активными TLE (глобальный кеш Celestrak)
    if tle_only:
        tle_sats = await tle_cache.get_all()
        tle_norad_ids = {str(s.get("NORAD_CAT_ID")) for s in tle_sats}
        items = [s for s in items if str(s.get("NORAD_CAT_ID")) in tle_norad_ids]

    # Только спутники из сессии пользователя
    if session and session_id:
        session_sats = await get_session_satellites(session_id)
        if session_sats:
            session_norad_ids = {str(s.get("NORAD_CAT_ID")) for s in session_sats}
            items = [s for s in items if str(s.get("NORAD_CAT_ID")) in session_norad_ids]

    if search:
        search_lower = search.lower()
        items = [s for s in items if search_lower in s.get("OBJECT_NAME", "").lower()]
    if owner:
        exclude_owners = {o.strip().upper() for o in owner.split(",")}
        items = [s for s in items if s.get("OWNER", "").upper() not in exclude_owners]
    if orbit_type:
        exclude_orbit_types = {o.strip().upper() for o in orbit_type.split(",")}
        items = [s for s in items if s.get("ORBIT_TYPE", "").upper() not in exclude_orbit_types]
    if object_type:
        exclude_object_types = {o.strip().upper() for o in object_type.split(",")}
        items = [s for s in items if s.get("OBJECT_TYPE", "").upper() not in exclude_object_types]
    if min_apogee is not None:
        items = [s for s in items if (s.get("APOGEE") or 0) >= min_apogee]
    if max_apogee is not None:
        items = [s for s in items if (s.get("APOGEE") or 0) <= max_apogee]
    if active_only:
        items = [s for s in items if s.get("OPS_STATUS_CODE") == "+"]

    total = len(items)
    return {
        "total": total,
        "limit": limit,
        "offset": offset,
        "items": items[offset: offset + limit],
    }


async def get_catalog_entry(norad_id: str, session: bool = False, session_id: str | None = None) -> dict:
    if session and session_id:
        session_sats = await get_session_satellites(session_id)
        if session_sats:
            sat = next((s for s in session_sats if str(s.get("NORAD_CAT_ID")) == norad_id), None)
            if not sat:
                raise SatelliteNotFound(f"Спутник {norad_id} не найден в сессии")

    entry = await satcat_cache.get_by_id(norad_id)
    if not entry:
        raise SatelliteNotFound(f"Спутник {norad_id} не найден в каталоге")
    return entry
