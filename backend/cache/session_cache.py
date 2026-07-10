import json
from cache.tle_cache import get_redis
from config import settings

SESSION_TTL = settings.SESSION_TTL_SECONDS


def _key(session_id: str) -> str:
    return f"session:{session_id}:satellites"


async def set_session_satellites(session_id: str, satellites: list[dict]) -> None:
    r = get_redis()
    await r.set(_key(session_id), json.dumps(satellites), ex=SESSION_TTL)


async def get_session_satellites(session_id: str) -> list[dict] | None:
    r = get_redis()
    value = await r.get(_key(session_id))
    return json.loads(value) if value else None


async def refresh_session(session_id: str) -> None:
    """Сбрасывает TTL сессии при активности пользователя."""
    r = get_redis()
    await r.expire(_key(session_id), SESSION_TTL)


async def delete_session(session_id: str) -> None:
    r = get_redis()
    await r.delete(_key(session_id))
