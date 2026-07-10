import json
import redis.asyncio as aioredis
from config import settings

_redis: aioredis.Redis | None = None

SATELLITES_KEY = "satellites"
LAST_UPDATED_KEY = "satellites:last_updated"


async def init_redis() -> None:
    global _redis
    _redis = aioredis.from_url(settings.REDIS_URL, decode_responses=True)


async def close_redis() -> None:
    global _redis
    if _redis:
        await _redis.aclose()
        _redis = None


def get_redis() -> aioredis.Redis:
    if _redis is None:
        raise RuntimeError("Redis не инициализирован. Вызови init_redis() при старте.")
    return _redis


async def set_satellites(satellites: list[dict]) -> None:
    from datetime import datetime, timezone
    r = get_redis()
    mapping = {
        str(sat["NORAD_CAT_ID"]): json.dumps(sat)
        for sat in satellites
        if sat.get("NORAD_CAT_ID")
    }
    async with r.pipeline() as pipe:
        await pipe.delete(SATELLITES_KEY)
        if mapping:
            await pipe.hset(SATELLITES_KEY, mapping=mapping)
        await pipe.set(LAST_UPDATED_KEY, datetime.now(timezone.utc).isoformat())
        await pipe.execute()


async def get_all() -> list[dict]:
    r = get_redis()
    values = await r.hvals(SATELLITES_KEY)
    return [json.loads(v) for v in values]


async def get_by_id(norad_id: str) -> dict | None:
    r = get_redis()
    value = await r.hget(SATELLITES_KEY, norad_id)
    return json.loads(value) if value else None


async def last_updated() -> str | None:
    r = get_redis()
    return await r.get(LAST_UPDATED_KEY)
