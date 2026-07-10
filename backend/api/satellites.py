from fastapi import APIRouter, Cookie, Query
from services.satellites import get_satellites, get_session_satellites, get_satellite_by_id

router = APIRouter(prefix="/satellites", tags=["Спутники"])


@router.get("")
async def get_satellites_route(
    search: str | None = Query(None),
    limit: int = Query(100, ge=1, le=20000),
    offset: int = Query(0, ge=0),
):
    """TLE-данные активных спутников из Celestrak (~14 000).

    Используется для отрисовки спутников на карте.
    Для фильтрации по стране, орбите и типу используй /catalog.
    """
    return await get_satellites(search, limit, offset)


@router.get("/session")
async def get_session_satellites_route(session_id: str | None = Cookie(None)):
    """TLE-данные спутников загруженных пользователем из файла или текста.

    Возвращает пустой список если сессии нет или она истекла.
    """
    return await get_session_satellites(session_id)


@router.get("/{norad_id}")
async def get_satellite_route(
    norad_id: str,
    session: bool = Query(False),
    session_id: str | None = Cookie(None),
):
    """TLE-данные конкретного спутника по NORAD ID.

    session=true — искать среди загруженных пользователем спутников, а не в Celestrak.
    """
    return await get_satellite_by_id(norad_id, session, session_id)
