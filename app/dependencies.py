"""FastAPI dependencies shared by the routers.

The objects themselves are created by the lifespan in ``main.py`` and kept in
``app.state``; tests replace these functions through ``dependency_overrides``.
"""

from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import Depends, Request
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.tokens import TokenService, User
from app.config import AuthSettings
from app.infrastructure.login_guard import LoginGuard
from app.infrastructure.queue_limiter import QueueLimiter
from app.services.auth import AuthService
from app.services.dispatcher import CommandDispatcher
from app.services.plot_reset import PlotReset
from app.services.plots import PlotService
from app.services.protocols import PlotLookup
from app.services.projects import ProjectService
from app.services.whitelist import WhitelistSync
from src.exceptions import AuthenticationError

# Swagger's Authorize dialog asks for the login and password and posts them here
_oauth2 = OAuth2PasswordBearer(
    tokenUrl="/api/auth/login",
    auto_error=False,
    description="Login and password of a school user",
)


def get_dispatcher(request: Request) -> CommandDispatcher:
    """Return the command dispatcher created at application startup.

    Args:
        request: The incoming request, used to reach the application state.

    Returns:
        The dispatcher stored in ``app.state.dispatcher`` by the lifespan.
    """
    return request.app.state.dispatcher


async def get_db(request: Request) -> AsyncIterator[AsyncSession]:
    """Open a database session for the request and close it afterwards.

    Args:
        request: The incoming request, used to reach the application state.

    Yields:
        A session from ``app.state.sessionmaker``; the code that uses it commits.
    """
    async with request.app.state.sessionmaker() as session:
        yield session


DbDep = Annotated[AsyncSession, Depends(get_db)]


def get_token_service(request: Request) -> TokenService:
    """Return the token service created at application startup.

    Args:
        request: The incoming request, used to reach the application state.

    Returns:
        The service stored in ``app.state.tokens`` by the lifespan.
    """
    return request.app.state.tokens


def get_queue_limiter(request: Request) -> QueueLimiter:
    """Return the queue limiter created at application startup.

    Args:
        request: The incoming request, used to reach the application state.

    Returns:
        The limiter stored in ``app.state.queue_limiter`` by the lifespan.
    """
    return request.app.state.queue_limiter


TokenServiceDep = Annotated[TokenService, Depends(get_token_service)]


def get_auth_settings(request: Request) -> AuthSettings:
    """Return the sign-in settings loaded at application startup."""
    return request.app.state.auth_settings


def get_login_guard(request: Request) -> LoginGuard:
    """Return the failed sign-in lock created at application startup."""
    return request.app.state.login_guard


AuthSettingsDep = Annotated[AuthSettings, Depends(get_auth_settings)]


def get_auth_service(
    session: DbDep,
    tokens: TokenServiceDep,
    settings: AuthSettingsDep,
    guard: Annotated[LoginGuard, Depends(get_login_guard)],
) -> AuthService:
    """Return the sign-in service for the request's session."""
    return AuthService(session, tokens, settings, guard)


AuthServiceDep = Annotated[AuthService, Depends(get_auth_service)]


async def get_current_user(
    token: Annotated[str | None, Depends(_oauth2)],
    tokens: TokenServiceDep,
) -> User:
    """Return the user named by the bearer token of the request.

    Args:
        token: The access token from ``Authorization: Bearer``, if any.
        tokens: Checks the token.

    Returns:
        The user the token belongs to.

    Raises:
        AuthenticationError: There is no bearer token, or it is invalid or expired.
    """
    if not token:
        raise AuthenticationError("Missing access token")
    return tokens.verify(token)


DispatcherDep = Annotated[CommandDispatcher, Depends(get_dispatcher)]
QueueLimiterDep = Annotated[QueueLimiter, Depends(get_queue_limiter)]
CurrentUserDep = Annotated[User, Depends(get_current_user)]


def get_project_service(user: CurrentUserDep, session: DbDep) -> ProjectService:
    """Return the project service of the signed-in user."""
    return ProjectService(session, int(user.id))


ProjectServiceDep = Annotated[ProjectService, Depends(get_project_service)]


def get_plot_lookup(session: DbDep) -> PlotLookup:
    """Return the lookup of users' plots for the request's session."""
    return PlotService(session)


PlotLookupDep = Annotated[PlotLookup, Depends(get_plot_lookup)]


def get_whitelist_sync(request: Request) -> WhitelistSync:
    """Return the whitelist sync created at application startup."""
    return request.app.state.whitelist


WhitelistSyncDep = Annotated[WhitelistSync, Depends(get_whitelist_sync)]


def get_plot_reset(request: Request) -> PlotReset:
    """Return the plot reset created at application startup."""
    return request.app.state.plot_reset


PlotResetDep = Annotated[PlotReset, Depends(get_plot_reset)]
