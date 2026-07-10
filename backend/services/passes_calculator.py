from datetime import datetime, timezone
from math import degrees, acos, asin, sqrt, radians, sin, cos, atan2, fmod
from sgp4.api import Satrec, jday
from exceptions import TLEParseError


EARTH_RADIUS_KM = 6371.0
MIN_ELEVATION_DEG = 15.0


def _gmst(jd: float, fr: float) -> float:
    """Среднее звёздное время Гринвича в градусах."""
    t = (jd + fr - 2451545.0) / 36525.0
    gmst = 280.46061837 + 360.98564736629 * (jd + fr - 2451545.0) + t * t * (0.000387933 - t / 38710000.0)
    return fmod(gmst, 360.0)


def _eci_to_geodetic(x: float, y: float, z: float, jd: float, fr: float) -> tuple[float, float, float]:
    """ECI (км) → (lat, lon в градусах, alt в км)."""
    gmst_rad = radians(_gmst(jd, fr))
    # Поворот из ECI в ECEF
    x_ecef = x * cos(gmst_rad) + y * sin(gmst_rad)
    y_ecef = -x * sin(gmst_rad) + y * cos(gmst_rad)
    z_ecef = z

    lon = degrees(atan2(y_ecef, x_ecef))
    p = sqrt(x_ecef ** 2 + y_ecef ** 2)
    lat = degrees(atan2(z_ecef, p))
    alt = sqrt(x_ecef ** 2 + y_ecef ** 2 + z_ecef ** 2) - EARTH_RADIUS_KM
    return lat, lon, alt


def _elevation(obs_lat: float, obs_lon: float, sat_lat: float, sat_lon: float, sat_alt_km: float) -> float:
    """Угол возвышения спутника над горизонтом наблюдателя (градусы)."""
    obs_lat_r = radians(obs_lat)
    obs_lon_r = radians(obs_lon)
    sat_lat_r = radians(sat_lat)
    sat_lon_r = radians(sat_lon)

    # Центральный угол между наблюдателем и проекцией спутника
    cos_central = (sin(obs_lat_r) * sin(sat_lat_r) +
                   cos(obs_lat_r) * cos(sat_lat_r) * cos(sat_lon_r - obs_lon_r))
    cos_central = max(-1.0, min(1.0, cos_central))
    central_angle = acos(cos_central)

    # Расстояние по поверхности и угол возвышения
    rho = EARTH_RADIUS_KM + sat_alt_km
    # Угол возвышения через теорему косинусов
    sin_el = (rho * cos(central_angle) - EARTH_RADIUS_KM) / sqrt(
        rho ** 2 + EARTH_RADIUS_KM ** 2 - 2 * rho * EARTH_RADIUS_KM * cos(central_angle)
    )
    return degrees(asin(max(-1.0, min(1.0, sin_el))))


def calculate_passes(
    tle_line1: str,
    tle_line2: str,
    lat: float,
    lon: float,
    start: datetime,
    end: datetime,
    step_seconds: int = 30,
) -> list[dict]:
    """
    Возвращает список пролётов спутника над точкой (lat, lon) в диапазоне [start, end].
    Каждый пролёт: {aos, los, max_elevation}
    """
    try:
        satellite = Satrec.twoline2rv(tle_line1, tle_line2)
    except Exception as e:
        raise TLEParseError(f"Не удалось создать объект спутника из TLE: {e}")

    passes = []
    current = start.replace(tzinfo=timezone.utc) if start.tzinfo is None else start
    end = end.replace(tzinfo=timezone.utc) if end.tzinfo is None else end

    in_pass = False
    aos = None
    max_el = 0.0

    while current <= end:
        jd, fr = jday(current.year, current.month, current.day,
                       current.hour, current.minute, current.second)
        e, r, _ = satellite.sgp4(jd, fr)

        if e == 0:
            sat_lat, sat_lon, sat_alt = _eci_to_geodetic(r[0], r[1], r[2], jd, fr)
            el = _elevation(lat, lon, sat_lat, sat_lon, sat_alt)

            if el >= MIN_ELEVATION_DEG:
                if not in_pass:
                    in_pass = True
                    aos = current
                    max_el = el
                else:
                    max_el = max(max_el, el)
            else:
                if in_pass:
                    passes.append({
                        "aos": aos.isoformat(),
                        "los": current.isoformat(),
                        "max_elevation": round(max_el, 2),
                    })
                    in_pass = False
                    max_el = 0.0

        current = datetime.fromtimestamp(current.timestamp() + step_seconds, tz=timezone.utc)

    if in_pass:
        passes.append({
            "aos": aos.isoformat(),
            "los": current.isoformat(),
            "max_elevation": round(max_el, 2),
        })

    return passes
