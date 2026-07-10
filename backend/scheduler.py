from apscheduler.schedulers.asyncio import AsyncIOScheduler
from config import settings

scheduler = AsyncIOScheduler()


def setup_scheduler() -> None:
    from services.celestrak import fetch_and_update

    scheduler.add_job(
        fetch_and_update,
        trigger="interval",
        hours=settings.TLE_UPDATE_INTERVAL_HOURS,
        id="tle_update",
        replace_existing=True,
    )
