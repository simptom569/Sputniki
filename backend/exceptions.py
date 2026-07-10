class AppError(Exception):
    """Базовый класс для всех бизнес-ошибок приложения."""
    status_code: int = 400

    def __init__(self, message: str):
        super().__init__(message)
        self.message = message


class TLEParseError(AppError):
    """Ошибка парсинга или валидации TLE-данных."""
    status_code = 400


class CelestrakUnavailable(AppError):
    """Celestrak недоступен или вернул некорректный ответ."""
    status_code = 503


class SatelliteNotFound(AppError):
    """Спутник с указанным NORAD ID не найден в кеше."""
    status_code = 404
