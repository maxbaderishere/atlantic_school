"""Conversion of application errors into HTTP responses."""

import logging

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.schemas.commands.base import CommandResult
from src.exceptions import (
    AppError,
    PluginActionError,
    PluginAuthError,
    PluginConnectionError,
)

logger = logging.getLogger(__name__)

# Plugin errors the client caused and can fix by changing the command.
# Any other code means the API and the plugin disagree: that is our fault, not the client's.
_CLIENT_ERROR_STATUS = {
    "unknown_block": status.HTTP_400_BAD_REQUEST,
    "unknown_entity": status.HTTP_400_BAD_REQUEST,
    "out_of_world": status.HTTP_400_BAD_REQUEST,
    "too_many_blocks": status.HTTP_400_BAD_REQUEST,
    "world_not_found": status.HTTP_404_NOT_FOUND,
    "player_not_found": status.HTTP_404_NOT_FOUND,
}


def _error(status_code: int, error: str, data: dict | None = None) -> JSONResponse:
    """Build an error response with a ``CommandResult`` body.

    Args:
        status_code: HTTP status of the response.
        error: Error message for the client.
        data: Extra details for the client.

    Returns:
        The JSON response.
    """
    body = CommandResult(ok=False, data=data, error=error)
    return JSONResponse(status_code=status_code, content=body.model_dump())


async def _plugin_action(_: Request, exc: Exception) -> JSONResponse:
    """Answer 400/404 for errors in the command, 502 for errors between API and plugin."""
    assert isinstance(exc, PluginActionError)
    status_code = _CLIENT_ERROR_STATUS.get(exc.code)
    if status_code is not None:
        return _error(status_code, exc.detail, {"code": exc.code})
    logger.error("Plugin rejected a request from the API (%s): %s", exc.code, exc.detail)
    return _error(status.HTTP_502_BAD_GATEWAY, "Minecraft server could not process the command", {"code": exc.code})


async def _plugin_connection(_: Request, exc: Exception) -> JSONResponse:
    """Answer 503 when the plugin cannot be reached."""
    assert isinstance(exc, PluginConnectionError)
    logger.warning("Plugin unavailable: %s", exc.detail)
    return _error(status.HTTP_503_SERVICE_UNAVAILABLE, "Minecraft server is unavailable")


async def _plugin_auth(_: Request, exc: Exception) -> JSONResponse:
    """Answer 502 when the plugin rejects the API token."""
    logger.error("Plugin rejected the API token: check PLUGIN_TOKEN")
    return _error(status.HTTP_502_BAD_GATEWAY, "API cannot authenticate with Minecraft server")


async def _app_error(_: Request, exc: Exception) -> JSONResponse:
    """Answer 500 for an application error with no specific handler."""
    assert isinstance(exc, AppError)
    logger.error("Unhandled application error: %s", exc.detail)
    return _error(status.HTTP_500_INTERNAL_SERVER_ERROR, "Internal error")


async def _validation(_: Request, exc: Exception) -> JSONResponse:
    """Answer 422 with the location and message of each validation error."""
    assert isinstance(exc, RequestValidationError)
    errors = [
        {"loc": list(e["loc"]), "msg": e["msg"]}
        for e in exc.errors()
    ]
    return _error(status.HTTP_422_UNPROCESSABLE_CONTENT, "Invalid request", {"errors": errors})


def register_exception_handlers(app: FastAPI) -> None:
    """Register the error handlers on the application.

    Args:
        app: The FastAPI application.
    """
    # Starlette picks the handler of the closest class in the MRO,
    # so specific errors win over the AppError fallback.
    app.add_exception_handler(PluginActionError, _plugin_action)
    app.add_exception_handler(PluginConnectionError, _plugin_connection)
    app.add_exception_handler(PluginAuthError, _plugin_auth)
    app.add_exception_handler(AppError, _app_error)
    app.add_exception_handler(RequestValidationError, _validation)
