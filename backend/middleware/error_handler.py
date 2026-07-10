import traceback
from fastapi import Request
from fastapi.responses import JSONResponse
from exceptions import AppError
from services.telegram_notifier import notify_error


async def error_middleware(request: Request, call_next):
    try:
        return await call_next(request)
    except AppError as e:
        return JSONResponse(status_code=e.status_code, content={"detail": e.message})
    except Exception as e:
        tb = traceback.format_exc()
        await notify_error(e, context=f"{request.method} {request.url}", tb=tb)
        return JSONResponse(status_code=500, content={"detail": "Internal server error"})
