from fastapi import APIRouter, Query, Cookie
from services.catalog import get_catalog, get_catalog_entry

router = APIRouter(prefix="/catalog", tags=["Метаданные объектов"])


@router.get("")
async def get_catalog_route(
    search: str | None = Query(None),
    owner: str | None = Query(None),
    orbit_type: str | None = Query(None),
    object_type: str | None = Query(None),
    min_apogee: int | None = Query(None),
    max_apogee: int | None = Query(None),
    active_only: bool = Query(False),
    limit: int = Query(100, ge=1, le=90000),
    offset: int = Query(0, ge=0),
    session: bool = Query(False),
    session_id: str | None = Cookie(None),
    tle_only: bool = Query(False),
):
    """Каталог объектов из satcat.csv (~68 000 записей) с фильтрацией.

    Параметры owner, orbit_type, object_type принимают список значений через запятую —
    объекты с указанными значениями будут исключены из результата.

    tle_only=true — только объекты у которых есть активные TLE в Celestrak (~14 000).
    session=true — только объекты из сессии пользователя (загруженные через /upload).
    """
    return await get_catalog(
        search, owner, orbit_type, object_type,
        min_apogee, max_apogee, active_only, limit, offset,
        session=session, session_id=session_id, tle_only=tle_only,
    )


@router.get("/{norad_id}")
async def get_catalog_entry_route(
    norad_id: str,
    session: bool = Query(False),
    session_id: str | None = Cookie(None),
):
    """Метаданные конкретного объекта из satcat по NORAD ID.

    session=true — дополнительно проверяет что спутник есть в сессии пользователя,
    возвращает 404 если его там нет даже при наличии в satcat.
    """
    return await get_catalog_entry(norad_id, session=session, session_id=session_id)
