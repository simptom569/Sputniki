import asyncio
import logging
import httpx
from config import settings


async def _send_telegram(text: str) -> None:
    if not settings.TELEGRAM_BOT_TOKEN or not settings.TELEGRAM_ERROR_CHAT_IDS:
        return
    async with httpx.AsyncClient() as client:
        for chat_id in settings.TELEGRAM_ERROR_CHAT_IDS:
            try:
                await client.post(
                    f"https://api.telegram.org/bot{settings.TELEGRAM_BOT_TOKEN}/sendMessage",
                    json={"chat_id": chat_id, "text": text, "parse_mode": "Markdown"},
                    timeout=5,
                )
            except Exception:
                pass


async def notify_error(exc: Exception, context: str = "", tb: str = "") -> None:
    """Отправляет traceback 500-й ошибки в указанные Telegram-чаты."""
    text = (
        f"🚨 *500 Internal Server Error*\n"
        f"{f'`{context}`' if context else ''}\n\n"
        f"```\n{tb[-3000:]}\n```"
    )
    await _send_telegram(text)


async def notify_warning(message: str, logger_name: str = "") -> None:
    """Отправляет WARNING-сообщение в Telegram."""
    text = (
        f"⚠️ *Warning*\n"
        f"{f'`{logger_name}`' if logger_name else ''}\n\n"
        f"{message[-3000:]}"
    )
    await _send_telegram(text)


class TelegramWarningHandler(logging.Handler):
    """Logging handler — отправляет WARNING и выше в Telegram."""

    def __init__(self):
        super().__init__(level=logging.WARNING)

    def emit(self, record: logging.LogRecord) -> None:
        # Пропускаем httpx/httpcore — они шумят на WARNING при сетевых ошибках
        if record.name.startswith(("httpx", "httpcore")):
            return

        message = self.format(record)
        try:
            loop = asyncio.get_running_loop()
            loop.create_task(notify_warning(message, logger_name=record.name))
        except RuntimeError:
            # Нет активного event loop — пропускаем
            pass
