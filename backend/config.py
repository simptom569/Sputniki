from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # Celestrak
    CELESTRAK_URL: str = "https://celestrak.org/NORAD/elements/gp.php"
    CELESTRAK_GROUP: str = "active"
    TLE_UPDATE_INTERVAL_HOURS: int = 6

    # Redis
    REDIS_URL: str = "redis://redis:6379"
    SESSION_TTL_SECONDS: int = 432000  # 5 дней

    # Telegram
    TELEGRAM_BOT_TOKEN: str = ""
    TELEGRAM_ERROR_CHAT_IDS: list[int] = []

    class Config:
        env_file = ".env"


settings = Settings()
