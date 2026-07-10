import logging
from fastapi import APIRouter
from fastapi.responses import JSONResponse
import cache.tle_cache as tle_cache

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/status", tags=["Статус"])


@router.get("")
async def get_status():
    """Статус сервиса: доступность Redis и актуальность TLE-данных.

    Возвращает 503 если Redis недоступен.
    """
    # Проверяем доступность Redis
    try:
        r = tle_cache.get_redis()
        await r.ping()
        redis_ok = True
    except Exception as e:
        logger.error("Redis недоступен: %s", e)
        redis_ok = False

    satellites_count = 0
    last_updated = None

    if redis_ok:
        try:
            satellites_count = await r.hlen(tle_cache.SATELLITES_KEY)
            last_updated = await tle_cache.last_updated()
        except Exception as e:
            logger.error("Ошибка чтения из Redis: %s", e)

    status = {
        "redis": "ok" if redis_ok else "unavailable",
        "satellites_count": satellites_count,
        "last_updated": last_updated,
    }

    code = 200 if redis_ok else 503
    return JSONResponse(content=status, status_code=code)
