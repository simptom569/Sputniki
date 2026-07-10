from fastapi import APIRouter, Query, Cookie, HTTPException
from datetime import datetime, timezone, timedelta
from services.passes import get_passes

router = APIRouter(prefix="/passes", tags=["Пролеты над"])


@router.get("")
async def get_passes_route(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
    norad_id: str | None = Query(None),
    from_dt: datetime | None = Query(None),
    to_dt: datetime | None = Query(None),
    session: bool = Query(False),
    session_id: str | None = Cookie(None),
):
    """Расчёт пролётов спутников над заданной точкой за период.

    session=true — использует TLE загруженные пользователем (из сессии), norad_id необязателен.
    session=false — использует глобальные TLE из Celestrak. norad_id необязателен,
    но без него выполняется фильтрация по наклонению орбиты.

    Максимальный период from_dt/to_dt — 5 дней.
    Даты from_dt/to_dt без timezone трактуются как UTC.
    По умолчанию период: от текущего момента до +24 часа.
    """
    now = datetime.now(timezone.utc)
    start = (from_dt.replace(tzinfo=timezone.utc) if from_dt and from_dt.tzinfo is None else from_dt) or now
    end = (to_dt.replace(tzinfo=timezone.utc) if to_dt and to_dt.tzinfo is None else to_dt) or (now + timedelta(hours=24))

    if (end - start) > timedelta(days=5):
        raise HTTPException(status_code=400, detail="Период не может превышать 5 дней")

    return await get_passes(lat, lon, norad_id, from_dt, to_dt, session, session_id)
