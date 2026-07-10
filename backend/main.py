import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from api.satellites import router as satellites_router
from api.passes import router as passes_router
from api.upload import router as upload_router
from api.status import router as status_router
from api.catalog import router as catalog_router
from middleware.error_handler import error_middleware
from scheduler import scheduler, setup_scheduler
from services.celestrak import fetch_and_update
from services.passes import init_executor, shutdown_executor
from services.telegram_notifier import TelegramWarningHandler
from cache.tle_cache import init_redis, close_redis

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logging.getLogger().addHandler(TelegramWarningHandler())
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_redis()
    init_executor()

    try:
        await fetch_and_update()
    except Exception as e:
        logger.warning("Не удалось загрузить TLE при старте: %s", e)

    setup_scheduler()
    scheduler.start()

    yield

    scheduler.shutdown()
    shutdown_executor()
    await close_redis()


app = FastAPI(title="Satellite Monitoring API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
    allow_credentials=True,
)

app.add_middleware(GZipMiddleware, minimum_size=1000)

app.middleware("http")(error_middleware)

app.include_router(satellites_router)
app.include_router(passes_router)
app.include_router(upload_router)
app.include_router(status_router)
app.include_router(catalog_router)
