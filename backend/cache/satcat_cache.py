import json
from cache.tle_cache import get_redis

SATCAT_KEY = "satcat"
SATCAT_UPDATED_KEY = "satcat:last_updated"


async def set_satcat(satcat: dict[str, dict]) -> None:
    from datetime import datetime, timezone
    r = get_redis()
    mapping = {norad_id: json.dumps(data) for norad_id, data in satcat.items()}
    async with r.pipeline() as pipe:
        await pipe.delete(SATCAT_KEY)
        if mapping:
            await pipe.hset(SATCAT_KEY, mapping=mapping)
        await pipe.set(SATCAT_UPDATED_KEY, datetime.now(timezone.utc).isoformat())
        await pipe.execute()


async def get_all() -> list[dict]:
    r = get_redis()
    values = await r.hvals(SATCAT_KEY)
    return [json.loads(v) for v in values]


async def get_by_id(norad_id: str) -> dict | None:
    r = get_redis()
    value = await r.hget(SATCAT_KEY, norad_id)
    return json.loads(value) if value else None
