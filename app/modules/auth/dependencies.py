"""FastAPI dependencies of sign-in: who sends the request, and the sign-in service."""

from typing import Annotated

from fastapi import Depends, Request
from fastapi.security import OAuth2PasswordBearer

from app.core.config import AuthSettings
from app.core.dependencies import DbDep
from app.core.exceptions import AuthenticationError, ForbiddenError
from app.modules.auth.login_guard import LoginGuard
from app.modules.auth.service import AuthService
from app.modules.auth.tokens import TokenService, User
from app.modules.users.roles import STAFF_ROLES, Actor
from app.modules.users.service import UserService

# Swagger's Authorize dialog asks for the login and password and posts them here
_oauth2 = OAuth2PasswordBearer(
    tokenUrl="/api/auth/login",
    auto_error=False,
    description="Login and password of a school user",
)


def get_token_service(request: Request) -> TokenService:
    """Return the token service created at application startup.

    Args:
        request: The incoming request, used to reach the application state.

    Returns:
        The service stored in ``app.state.tokens`` by the lifespan.
    """
    return request.app.state.tokens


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


CurrentUserDep = Annotated[User, Depends(get_current_user)]


async def get_program_user(
    token: Annotated[str | None, Depends(_oauth2)],
    tokens: TokenServiceDep,
) -> User:
    """Return the user whose program sends the request: a run token is accepted as well.

    Only for game commands: a program must not reach the rest of the API.

    Raises:
        AuthenticationError: There is no bearer token, or it is invalid or expired.
    """
    if not token:
        raise AuthenticationError("Missing access token")
    return tokens.verify(token, kinds=("access", "run"))


ProgramUserDep = Annotated[User, Depends(get_program_user)]


async def get_actor(user: CurrentUserDep, session: DbDep) -> Actor:
    """Return the signed-in user with the role the database has now.

    The role is never read from the token, so a dismissed teacher loses access at once.

    Raises:
        AuthenticationError: No token, or the user is missing or disabled.
    """
    actor = await UserService(session).actor(int(user.id))
    if actor is None:
        raise AuthenticationError("User is disabled")
    return actor


async def get_staff(actor: Annotated[Actor, Depends(get_actor)]) -> Actor:
    """Return the actor if they are a teacher or an admin.

    Raises:
        ForbiddenError: The user is a student.
    """
    if actor.role not in STAFF_ROLES:
        raise ForbiddenError("This is for teachers and admins")
    return actor


async def get_admin(actor: Annotated[Actor, Depends(get_actor)]) -> Actor:
    """Return the actor if they are an admin.

    Raises:
        ForbiddenError: The user is not an admin.
    """
    if actor.role != "admin":
        raise ForbiddenError("This is for admins")
    return actor


ActorDep = Annotated[Actor, Depends(get_actor)]
StaffDep = Annotated[Actor, Depends(get_staff)]
AdminDep = Annotated[Actor, Depends(get_admin)]
