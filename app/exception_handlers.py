import logging

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.schemas.commands.base import CommandResult
from src.exceptions import AppError, CommandRejectedError, RconAuthError, RconConnectionError

logger = logging.getLogger(__name__)


def _error(status_code: int, error: str, data: dict | None = None) -> JSONResponse:
    body = CommandResult(ok=False, data=data, error=error)
    return JSONResponse(status_code=status_code, content=body.model_dump())


async def _command_rejected(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, CommandRejectedError)
    return _error(status.HTTP_400_BAD_REQUEST, exc.detail, {"output": exc.output})


async def _rcon_connection(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, RconConnectionError)
    logger.warning("RCON unavailable: %s", exc.detail)
    return _error(status.HTTP_503_SERVICE_UNAVAILABLE, "Minecraft server is unavailable")


async def _rcon_auth(_: Request, exc: Exception) -> JSONResponse:
    logger.error("RCON authentication failed: check RCON_PASSWORD")
    return _error(status.HTTP_502_BAD_GATEWAY, "API cannot authenticate with Minecraft server")


async def _app_error(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, AppError)
    logger.error("Unhandled application error: %s", exc.detail)
    return _error(status.HTTP_500_INTERNAL_SERVER_ERROR, "Internal error")


async def _validation(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, RequestValidationError)
    errors = [
        {"loc": list(e["loc"]), "msg": e["msg"]}
        for e in exc.errors()
    ]
    return _error(status.HTTP_422_UNPROCESSABLE_CONTENT, "Invalid request", {"errors": errors})


def register_exception_handlers(app: FastAPI) -> None:
    # Starlette picks the handler of the closest class in the MRO,
    # so specific errors win over the AppError fallback.
    app.add_exception_handler(CommandRejectedError, _command_rejected)
    app.add_exception_handler(RconConnectionError, _rcon_connection)
    app.add_exception_handler(RconAuthError, _rcon_auth)
    app.add_exception_handler(AppError, _app_error)
    app.add_exception_handler(RequestValidationError, _validation)
