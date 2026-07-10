import csv
import httpx
from exceptions import CelestrakUnavailable

SATCAT_URL = "https://celestrak.org/pub/satcat.csv"

SATCAT_FIELDS = ["OBJECT_NAME", "OBJECT_ID", "NORAD_CAT_ID", "OBJECT_TYPE",
                 "OPS_STATUS_CODE", "OWNER", "LAUNCH_DATE", "LAUNCH_SITE",
                 "DECAY_DATE", "PERIOD", "INCLINATION", "APOGEE", "PERIGEE",
                 "RCS", "DATA_STATUS_CODE", "ORBIT_CENTER", "ORBIT_TYPE"]


async def fetch_satcat() -> dict[str, dict]:
    """Загружает satcat.csv и возвращает {norad_id: {OWNER, OBJECT_TYPE, ...}}"""
    try:
        async with httpx.AsyncClient(timeout=60) as client:
            response = await client.get(SATCAT_URL)
            response.raise_for_status()
    except httpx.HTTPError as e:
        raise CelestrakUnavailable(f"Не удалось загрузить satcat.csv: {e}")

    result = {}
    reader = csv.DictReader(response.text.splitlines(), fieldnames=SATCAT_FIELDS)
    for row in reader:
        norad_id = row.get("NORAD_CAT_ID", "").strip()
        if not norad_id or not norad_id.isdigit():
            continue
        result[norad_id] = {
            "NORAD_CAT_ID": int(norad_id),
            "OBJECT_NAME": row.get("OBJECT_NAME", "").strip(),
            "OBJECT_ID": row.get("OBJECT_ID", "").strip(),
            "OWNER": row.get("OWNER", "").strip(),
            "OBJECT_TYPE": row.get("OBJECT_TYPE", "").strip(),
            "OPS_STATUS_CODE": row.get("OPS_STATUS_CODE", "").strip(),
            "LAUNCH_DATE": row.get("LAUNCH_DATE", "").strip(),
            "LAUNCH_SITE": row.get("LAUNCH_SITE", "").strip(),
            "DECAY_DATE": row.get("DECAY_DATE", "").strip() or None,
            "PERIOD": _float(row.get("PERIOD")),
            "INCLINATION": _float(row.get("INCLINATION")),
            "APOGEE": _int(row.get("APOGEE")),
            "PERIGEE": _int(row.get("PERIGEE")),
            "ORBIT_TYPE": row.get("ORBIT_TYPE", "").strip(),
        }
    return result


def _int(value: str | None) -> int | None:
    try:
        return int(value.strip())
    except (ValueError, AttributeError):
        return None


def _float(value: str | None) -> float | None:
    try:
        return float(value.strip())
    except (ValueError, AttributeError):
        return None
