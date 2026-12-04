"""FastAPI dependencies shared by the routers.

The objects themselves are created by the lifespan in ``main.py`` and kept in
``app.state``; tests replace these functions through ``dependency_overrides``.
"""

from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.tokens import TokenService, User
from app.infrastructure.queue_limiter import QueueLimiter
from app.services.dispatcher import CommandDispatcher
from src.exceptions import AuthenticationError

_bearer = HTTPBearer(auto_error=False, description="IDE access token")


def get_dispatcher(request: Request) -> CommandDispatcher:
    """Return the command dispatcher created at application startup.

    Args:
        request: The incoming request, used to reach the application state.

    Returns:
        The dispatcher stored in ``app.state.dispatcher`` by the lifespan.
    """
    return request.app.state.dispatcher


async def get_session(request: Request) -> AsyncIterator[AsyncSession]:
    """Open a database session for the request and close it afterwards.

    Args:
        request: The incoming request, used to reach the application state.

    Yields:
        A session from ``app.state.sessionmaker``; the code that uses it commits.
    """
    async with request.app.state.sessionmaker() as session:
        yield session


SessionDep = Annotated[AsyncSession, Depends(get_session)]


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


async def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
    tokens: TokenServiceDep,
) -> User:
    """Return the user named by the bearer token of the request.

    Args:
        credentials: The ``Authorization: Bearer`` header, if any.
        tokens: Checks the token.

    Returns:
        The user the token belongs to.

    Raises:
        AuthenticationError: There is no bearer token, or it is invalid or expired.
    """
    if credentials is None:
        raise AuthenticationError("Missing access token")
    return tokens.verify(credentials.credentials)


DispatcherDep = Annotated[CommandDispatcher, Depends(get_dispatcher)]
QueueLimiterDep = Annotated[QueueLimiter, Depends(get_queue_limiter)]
CurrentUserDep = Annotated[User, Depends(get_current_user)]
