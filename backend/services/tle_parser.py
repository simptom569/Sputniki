from exceptions import TLEParseError


def _checksum(line: str) -> int:
    total = 0
    for ch in line[:-1]:
        if ch.isdigit():
            total += int(ch)
        elif ch == "-":
            total += 1
    return total % 10


def _validate_line(line: str, expected_num: int) -> None:
    if len(line) != 69:
        raise TLEParseError(f"Строка {expected_num} должна содержать 69 символов, получено {len(line)}")
    if line[0] != str(expected_num):
        raise TLEParseError(f"Строка {expected_num} должна начинаться с '{expected_num}'")
    if _checksum(line) != int(line[-1]):
        raise TLEParseError(f"Контрольная сумма строки {expected_num} не совпадает")


def parse_tle_file(content: str) -> list[dict]:
    """Парсит TLE-файл (3-строчный формат) и возвращает список спутников."""
    lines = [l.strip() for l in content.strip().splitlines() if l.strip()]

    if len(lines) % 3 != 0:
        raise TLEParseError("Файл должен содержать блоки по 3 строки: имя, TLE-1, TLE-2")

    satellites = []
    for i in range(0, len(lines), 3):
        name = lines[i]
        line1 = lines[i + 1]
        line2 = lines[i + 2]

        _validate_line(line1, 1)
        _validate_line(line2, 2)

        norad_id = line1[2:7].strip()

        satellites.append({
            "OBJECT_NAME": name,
            "NORAD_CAT_ID": norad_id,
            "TLE_LINE1": line1,
            "TLE_LINE2": line2,
        })

    return satellites
