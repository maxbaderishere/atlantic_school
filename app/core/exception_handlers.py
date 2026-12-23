"""Conversion of application errors into HTTP responses."""

import logging

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.core.exceptions import (
    AdminRoleError,
    AppError,
    AuthenticationError,
    EntryKeyReusedError,
    ForbiddenError,
    GalleryEntryChangedError,
    GalleryEntryNotFoundError,
    GalleryError,
    GroupHasLessonsError,
    GroupNameTakenError,
    GroupNotFoundError,
    IndividualGroupFullError,
    InvalidInviteError,
    LessonClosedError,
    LessonNotConductedError,
    LessonNotFoundError,
    LessonNotStartedError,
    NoPlotError,
    PackageNotFoundError,
    PanelError,
    PaymentError,
    PaymentKeyReusedError,
    PaymentNotFoundError,
    PaymentNotPaidError,
    PaymentProviderNotFoundError,
    PaymentsUnavailableError,
    PersonNotFoundError,
    PluginActionError,
    PluginAuthError,
    PluginConnectionError,
    ProjectChangedError,
    ProjectError,
    ProjectFormatError,
    ProjectLimitError,
    ProjectNameTakenError,
    ProjectNotFoundError,
    RoleInUseError,
    ScheduleConflictError,
    TooManyPaymentsError,
    TooManyRequestsError,
    TooMuchProgressError,
    UserExistsError,
    WebhookSignatureError,
    WrongPasswordError,
    WrongRoleError,
)
from app.core.schemas import CommandResult

logger = logging.getLogger(__name__)

# Plugin errors the client caused and can fix by changing the command.
# Any other code means the API and the plugin disagree: that is our fault, not the client's.
_CLIENT_ERROR_STATUS = {
    "unknown_block": status.HTTP_400_BAD_REQUEST,
    "unknown_entity": status.HTTP_400_BAD_REQUEST,
    "unknown_item": status.HTTP_400_BAD_REQUEST,
    "forbidden_item": status.HTTP_400_BAD_REQUEST,
    "unknown_particle": status.HTTP_400_BAD_REQUEST,
    "unknown_sound": status.HTTP_400_BAD_REQUEST,
    "unknown_effect": status.HTTP_400_BAD_REQUEST,
    "forbidden_effect": status.HTTP_400_BAD_REQUEST,
    "out_of_world": status.HTTP_400_BAD_REQUEST,
    "too_many_blocks": status.HTTP_400_BAD_REQUEST,
    "out_of_workspace": status.HTTP_400_BAD_REQUEST,
    "world_not_found": status.HTTP_404_NOT_FOUND,
    "player_not_found": status.HTTP_404_NOT_FOUND,
    "not_your_entity": status.HTTP_403_FORBIDDEN,
    "entity_gone": status.HTTP_404_NOT_FOUND,
    "no_path": status.HTTP_400_BAD_REQUEST,
    "cannot_walk": status.HTTP_400_BAD_REQUEST,
    "entity_frozen": status.HTTP_400_BAD_REQUEST,
    "too_far": status.HTTP_400_BAD_REQUEST,
    "target_blocked": status.HTTP_400_BAD_REQUEST,
    "target_in_air": status.HTTP_400_BAD_REQUEST,
    # the student cleared their plot while the code ran: its waiting commands were cancelled
    "plot_reset": status.HTTP_409_CONFLICT,
}


_PLUGIN_QUEUE_FULL = "queue_full"
"""The plugin's own queue for the user is full: answered like the API's queue limit."""

_PLUGIN_QUEUE_RETRY_AFTER = 1
"""Seconds to wait after the plugin refused a command with a full queue."""


def _error(
    status_code: int,
    error: str,
    data: dict | None = None,
    headers: dict[str, str] | None = None,
) -> JSONResponse:
    """Build an error response with a ``CommandResult`` body.

    Args:
        status_code: HTTP status of the response.
        error: Error message for the client.
        data: Extra details for the client.
        headers: Extra response headers.

    Returns:
        The JSON response.
    """
    body = CommandResult(ok=False, data=data, error=error)
    return JSONResponse(status_code=status_code, content=body.model_dump(), headers=headers)


def _too_many(error: str, retry_after: int, code: str) -> JSONResponse:
    """Answer 429 with ``Retry-After``: the ``mc`` module waits and repeats the command."""
    return _error(
        status.HTTP_429_TOO_MANY_REQUESTS,
        error,
        {"code": code},
        headers={"Retry-After": str(retry_after)},
    )


async def _plugin_action(_: Request, exc: Exception) -> JSONResponse:
    """Answer 400/404 for errors in the command, 502 for errors between API and plugin."""
    assert isinstance(exc, PluginActionError)
    if exc.code == _PLUGIN_QUEUE_FULL:
        return _too_many(exc.detail, _PLUGIN_QUEUE_RETRY_AFTER, _PLUGIN_QUEUE_FULL)
    status_code = _CLIENT_ERROR_STATUS.get(exc.code)
    if status_code is not None:
        return _error(status_code, exc.detail, {"code": exc.code})
    logger.error("Plugin rejected a request from the API (%s): %s", exc.code, exc.detail)
    return _error(
        status.HTTP_502_BAD_GATEWAY, "Minecraft server could not process the command", {"code": exc.code}
    )


async def _plugin_connection(_: Request, exc: Exception) -> JSONResponse:
    """Answer 503 when the plugin cannot be reached."""
    assert isinstance(exc, PluginConnectionError)
    logger.warning("Plugin unavailable: %s", exc.detail)
    return _error(status.HTTP_503_SERVICE_UNAVAILABLE, "Minecraft server is unavailable")


async def _plugin_auth(_: Request, exc: Exception) -> JSONResponse:
    """Answer 502 when the plugin rejects the API token."""
    logger.error("Plugin rejected the API token: check PLUGIN_TOKEN")
    return _error(status.HTTP_502_BAD_GATEWAY, "API cannot authenticate with Minecraft server")


async def _authentication(_: Request, exc: Exception) -> JSONResponse:
    """Answer 401 when the request has no valid access token."""
    assert isinstance(exc, AuthenticationError)
    return _error(
        status.HTTP_401_UNAUTHORIZED,
        exc.detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


async def _forbidden(_: Request, exc: Exception) -> JSONResponse:
    """Answer 403 when the user's role does not allow the request."""
    assert isinstance(exc, ForbiddenError)
    return _error(status.HTTP_403_FORBIDDEN, exc.detail, {"code": exc.code})


async def _no_plot(_: Request, exc: Exception) -> JSONResponse:
    """Answer 409 when the user has no plot yet."""
    assert isinstance(exc, NoPlotError)
    return _error(status.HTTP_409_CONFLICT, exc.detail, {"code": exc.code})


async def _too_much_progress(_: Request, exc: Exception) -> JSONResponse:
    """Answer 409 when a user's progress would exceed the limits."""
    assert isinstance(exc, TooMuchProgressError)
    return _error(status.HTTP_409_CONFLICT, exc.detail, {"code": exc.code})


async def _invalid_invite(_: Request, exc: Exception) -> JSONResponse:
    """Answer 400 when registration has no valid invite code."""
    assert isinstance(exc, InvalidInviteError)
    return _error(status.HTTP_400_BAD_REQUEST, exc.detail, {"code": exc.code})


async def _wrong_password(_: Request, exc: Exception) -> JSONResponse:
    """Answer 400 when the current password typed to change it is wrong."""
    assert isinstance(exc, WrongPasswordError)
    return _error(status.HTTP_400_BAD_REQUEST, exc.detail, {"code": exc.code})


async def _user_exists(_: Request, exc: Exception) -> JSONResponse:
    """Answer 409 when a new user's login or nick is taken."""
    assert isinstance(exc, UserExistsError)
    return _error(status.HTTP_409_CONFLICT, exc.detail, {"code": exc.code})


_PROJECT_ERROR_STATUS: dict[type[ProjectError], int] = {
    ProjectNotFoundError: status.HTTP_404_NOT_FOUND,
    ProjectNameTakenError: status.HTTP_409_CONFLICT,
    ProjectLimitError: status.HTTP_409_CONFLICT,
    ProjectChangedError: status.HTTP_409_CONFLICT,
    ProjectFormatError: status.HTTP_422_UNPROCESSABLE_CONTENT,
}


async def _project(_: Request, exc: Exception) -> JSONResponse:
    """Answer 404/409/422 with ``data.code`` when a project request cannot be carried out."""
    assert isinstance(exc, ProjectError)
    status_code = _PROJECT_ERROR_STATUS.get(type(exc), status.HTTP_400_BAD_REQUEST)
    return _error(status_code, exc.detail, {"code": exc.code})


_GALLERY_ERROR_STATUS: dict[type[GalleryError], int] = {
    GalleryEntryNotFoundError: status.HTTP_404_NOT_FOUND,
    GalleryEntryChangedError: status.HTTP_409_CONFLICT,
}


async def _gallery(_: Request, exc: Exception) -> JSONResponse:
    """Answer 404/409 with ``data.code`` when a gallery request cannot be carried out."""
    assert isinstance(exc, GalleryError)
    status_code = _GALLERY_ERROR_STATUS.get(type(exc), status.HTTP_400_BAD_REQUEST)
    return _error(status_code, exc.detail, {"code": exc.code})


_PAYMENT_ERROR_STATUS: dict[type[PaymentError], int] = {
    PackageNotFoundError: status.HTTP_404_NOT_FOUND,
    PaymentNotFoundError: status.HTTP_404_NOT_FOUND,
    PaymentProviderNotFoundError: status.HTTP_404_NOT_FOUND,
    PaymentKeyReusedError: status.HTTP_409_CONFLICT,
    TooManyPaymentsError: status.HTTP_409_CONFLICT,
    PaymentNotPaidError: status.HTTP_409_CONFLICT,
    PaymentsUnavailableError: status.HTTP_503_SERVICE_UNAVAILABLE,
    WebhookSignatureError: status.HTTP_401_UNAUTHORIZED,
}


async def _payment(_: Request, exc: Exception) -> JSONResponse:
    """Answer 401/404/409/503 with ``data.code`` when a payment request cannot be carried out."""
    assert isinstance(exc, PaymentError)
    status_code = _PAYMENT_ERROR_STATUS.get(type(exc), status.HTTP_400_BAD_REQUEST)
    return _error(status_code, exc.detail, {"code": exc.code})


_PANEL_ERROR_STATUS: dict[type[PanelError], int] = {
    PersonNotFoundError: status.HTTP_404_NOT_FOUND,
    GroupNotFoundError: status.HTTP_404_NOT_FOUND,
    AdminRoleError: status.HTTP_409_CONFLICT,
    WrongRoleError: status.HTTP_409_CONFLICT,
    EntryKeyReusedError: status.HTTP_409_CONFLICT,
    RoleInUseError: status.HTTP_409_CONFLICT,
    GroupNameTakenError: status.HTTP_409_CONFLICT,
    GroupHasLessonsError: status.HTTP_409_CONFLICT,
    IndividualGroupFullError: status.HTTP_409_CONFLICT,
    LessonNotFoundError: status.HTTP_404_NOT_FOUND,
    LessonClosedError: status.HTTP_409_CONFLICT,
    LessonNotStartedError: status.HTTP_409_CONFLICT,
    LessonNotConductedError: status.HTTP_409_CONFLICT,
    ScheduleConflictError: status.HTTP_409_CONFLICT,
}


async def _panel(_: Request, exc: Exception) -> JSONResponse:
    """Answer 404/409 with ``data.code`` (and what holds a role, or who is busy) for the teacher's panel."""
    assert isinstance(exc, PanelError)
    status_code = _PANEL_ERROR_STATUS.get(type(exc), status.HTTP_400_BAD_REQUEST)
    data: dict = {"code": exc.code}
    if isinstance(exc, RoleInUseError):
        data |= {"groups": exc.groups, "lessons": exc.lessons}
    if isinstance(exc, ScheduleConflictError):
        data |= {"conflicts": [conflict.model_dump(mode="json") for conflict in exc.conflicts]}
    return _error(status_code, exc.detail, data)


async def _too_many_requests(_: Request, exc: Exception) -> JSONResponse:
    """Answer 429 when the user's command queue is full or sign-ins are throttled."""
    assert isinstance(exc, TooManyRequestsError)
    return _too_many(exc.detail, exc.retry_after, exc.code)


async def _app_error(_: Request, exc: Exception) -> JSONResponse:
    """Answer 500 for an application error with no specific handler."""
    assert isinstance(exc, AppError)
    logger.error("Unhandled application error: %s", exc.detail)
    return _error(status.HTTP_500_INTERNAL_SERVER_ERROR, "Internal error")


async def _validation(_: Request, exc: Exception) -> JSONResponse:
    """Answer 422 with the location and message of each validation error."""
    assert isinstance(exc, RequestValidationError)
    errors = [{"loc": list(e["loc"]), "msg": e["msg"]} for e in exc.errors()]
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
    app.add_exception_handler(AuthenticationError, _authentication)
    app.add_exception_handler(ForbiddenError, _forbidden)
    app.add_exception_handler(NoPlotError, _no_plot)
    app.add_exception_handler(TooMuchProgressError, _too_much_progress)
    app.add_exception_handler(InvalidInviteError, _invalid_invite)
    app.add_exception_handler(WrongPasswordError, _wrong_password)
    app.add_exception_handler(UserExistsError, _user_exists)
    app.add_exception_handler(TooManyRequestsError, _too_many_requests)
    app.add_exception_handler(ProjectError, _project)
    app.add_exception_handler(GalleryError, _gallery)
    app.add_exception_handler(PaymentError, _payment)
    app.add_exception_handler(PanelError, _panel)
    app.add_exception_handler(AppError, _app_error)
    app.add_exception_handler(RequestValidationError, _validation)
