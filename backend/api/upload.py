import uuid
import logging
from fastapi import APIRouter, UploadFile, File, Cookie, Response, HTTPException
from pydantic import BaseModel
from services.tle_parser import parse_tle_file
from cache.session_cache import set_session_satellites, delete_session
from config import settings

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/satellites", tags=["Работа с TLE данными"])

SESSION_COOKIE = "session_id"
MAX_UPLOAD_SIZE = 10 * 1024 * 1024  # 10 MB


def _ensure_session(session_id: str | None, response: Response) -> str:
    """Возвращает существующий или создаёт новый session_id и устанавливает cookie."""
    if not session_id:
        session_id = str(uuid.uuid4())
        response.set_cookie(
            key=SESSION_COOKIE,
            value=session_id,
            httponly=True,
            max_age=settings.SESSION_TTL_SECONDS,
            samesite="lax",
        )
    return session_id


@router.post("/upload")
async def upload_tle(
    response: Response,
    file: UploadFile = File(...),
    session_id: str | None = Cookie(None),
):
    """Загрузка TLE из файла."""
    content = await file.read()

    if len(content) > MAX_UPLOAD_SIZE:
        raise HTTPException(status_code=413, detail=f"Файл слишком большой. Максимум {MAX_UPLOAD_SIZE // 1024 // 1024} МБ.")

    try:
        text = content.decode("utf-8")
    except UnicodeDecodeError:
        raise HTTPException(status_code=400, detail="Файл должен быть в кодировке UTF-8.")

    session_id = _ensure_session(session_id, response)
    satellites = parse_tle_file(text)
    await set_session_satellites(session_id, satellites)

    logger.info("Загружено %d спутников (файл) в сессию %s", len(satellites), session_id)
    return {"session_id": session_id, "count": len(satellites), "satellites": satellites}


class TLETextInput(BaseModel):
    tle_text: str


@router.post("/upload/text")
async def upload_tle_text(
    body: TLETextInput,
    response: Response,
    session_id: str | None = Cookie(None),
):
    """Загрузка TLE из текстового поля."""
    if len(body.tle_text) > MAX_UPLOAD_SIZE:
        raise HTTPException(status_code=413, detail="Текст слишком большой.")

    session_id = _ensure_session(session_id, response)
    satellites = parse_tle_file(body.tle_text)
    await set_session_satellites(session_id, satellites)

    logger.info("Загружено %d спутников (текст) в сессию %s", len(satellites), session_id)
    return {"session_id": session_id, "count": len(satellites), "satellites": satellites}


@router.delete("/session")
async def clear_session(
    response: Response,
    session_id: str | None = Cookie(None),
):
    """Удаляет все загруженные пользователем спутники и очищает сессию."""
    if session_id:
        await delete_session(session_id)
        response.delete_cookie(key=SESSION_COOKIE)
        logger.info("Сессия %s очищена", session_id)
    return {"ok": True}
