import asyncio
import logging
import httpx
from config import settings
from exceptions import CelestrakUnavailable
from services.satcat import fetch_satcat
import cache.tle_cache as tle_cache
import cache.satcat_cache as satcat_cache

logger = logging.getLogger(__name__)


def _parse_tle_text(text: str) -> dict[str, tuple[str, str]]:
    """Парсит TLE-текст и возвращает {norad_id: (line1, line2)}."""
    lines = [l.strip() for l in text.strip().splitlines() if l.strip()]
    result = {}
    i = 0
    while i < len(lines):
        if not lines[i].startswith("1 ") and not lines[i].startswith("2 "):
            i += 1
            continue
        if i + 1 < len(lines) and lines[i].startswith("1 ") and lines[i + 1].startswith("2 "):
            line1 = lines[i]
            line2 = lines[i + 1]
            norad_id = line1[2:7].strip()
            result[norad_id] = (line1, line2)
            i += 2
        else:
            i += 1
    return result


async def fetch_and_update() -> None:
    """Загружает TLE + satcat с Celestrak, мержит и обновляет кеш."""
    url = settings.CELESTRAK_URL
    group = settings.CELESTRAK_GROUP

    logger.info("Загрузка TLE (группа: %s)...", group)
    try:
        async with httpx.AsyncClient(timeout=30) as client:
            json_resp, tle_resp = await asyncio.gather(
                client.get(url, params={"GROUP": group, "FORMAT": "json"}),
                client.get(url, params={"GROUP": group, "FORMAT": "tle"}),
            )
            json_resp.raise_for_status()
            tle_resp.raise_for_status()
            satellites = json_resp.json()
            tle_map = _parse_tle_text(tle_resp.text)
    except httpx.HTTPError as e:
        raise CelestrakUnavailable(f"Не удалось загрузить TLE с Celestrak: {e}")

    if not isinstance(satellites, list) or len(satellites) == 0:
        raise CelestrakUnavailable("Celestrak вернул пустой или некорректный ответ")

    # Загружаем satcat (не критично — при ошибке продолжаем без него)
    logger.info("Загрузка satcat.csv...")
    try:
        satcat = await fetch_satcat()
        await satcat_cache.set_satcat(satcat)
        logger.info("Satcat сохранён: %d объектов", len(satcat))
    except CelestrakUnavailable as e:
        logger.warning("Не удалось загрузить satcat: %s. Продолжаем без него.", e)
        satcat = {}

    # Сохраняем только нужные для карты поля (TLE + минимум метаданных)
    tle_satellites = []
    for sat in satellites:
        norad_id = str(sat.get("NORAD_CAT_ID", "")).strip()
        line1, line2 = tle_map.get(norad_id, (None, None))
        if not line1 or not line2:
            continue
        tle_satellites.append({
            "NORAD_CAT_ID": sat.get("NORAD_CAT_ID"),
            "OBJECT_NAME": sat.get("OBJECT_NAME"),
            "EPOCH": sat.get("EPOCH"),
            "TLE_LINE1": line1,
            "TLE_LINE2": line2,
        })

    await tle_cache.set_satellites(tle_satellites)
    logger.info("TLE сохранены: %d спутников", len(tle_satellites))
