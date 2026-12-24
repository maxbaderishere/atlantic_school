"""Sign-in endpoints: registration, login and password, token refresh, sign-out.

The access token comes in the body; the refresh token in an HttpOnly cookie
limited to ``/api/auth``, so page scripts cannot read it and it is not sent with
other requests. After a page reload the IDE calls ``/refresh`` and is signed in again.
"""

from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Cookie, Depends, Response, status
from fastapi.responses import JSONResponse
from fastapi.security import OAuth2PasswordRequestForm

from app.core.config import AuthSettings
from app.core.dependencies import DbDep
from app.core.errors import ErrorResult
from app.core.exceptions import AuthenticationError
from app.core.schemas import CommandResult
from app.modules.auth.dependencies import (
    ActorDep,
    AuthServiceDep,
    AuthSettingsDep,
    CurrentUserDep,
    TokenServiceDep,
)
from app.modules.auth.schemas import (
    AvatarChoice,
    PasswordChange,
    Profile,
    RegisterRequest,
    RegistrationInfo,
    RunTokenResponse,
    TokenResponse,
    UserInfo,
)
from app.modules.auth.service import TokenPair
from app.modules.users.dependencies import WhitelistSyncDep
from app.modules.users.service import UserService

REFRESH_COOKIE = "mcide_refresh"
COOKIE_PATH = "/api/auth"

auth_router = APIRouter(tags=["auth"], prefix="/api/auth")

RefreshCookie = Annotated[str | None, Cookie(alias=REFRESH_COOKIE, include_in_schema=False)]


def _token_response(
    pair: TokenPair, settings: AuthSettings, status_code: int = status.HTTP_200_OK
) -> JSONResponse:
    """Answer with the access token and set the refresh cookie."""
    body = TokenResponse(
        access_token=pair.access_token,
        expires_in=pair.access_expires_in,
        user=UserInfo(
            id=pair.user.id,
            username=pair.username,
            mc_nick=pair.user.nick,
            role=pair.role,
            avatar=pair.avatar,
        ),
    )
    response = JSONResponse(body.model_dump(), status_code=status_code, headers={"Cache-Control": "no-store"})
    response.set_cookie(
        REFRESH_COOKIE,
        pair.refresh_token,
        max_age=pair.refresh_expires_in,
        path=COOKIE_PATH,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="strict",
    )
    return response


def _signed_out(error: AuthenticationError, settings: AuthSettings) -> JSONResponse:
    """Answer 401 and drop the refresh cookie."""
    body = CommandResult(ok=False, error=error.detail)
    response = JSONResponse(body.model_dump(), status_code=status.HTTP_401_UNAUTHORIZED)
    response.delete_cookie(
        REFRESH_COOKIE, path=COOKIE_PATH, httponly=True, secure=settings.cookie_secure, samesite="strict"
    )
    return response


@auth_router.post("/login", response_model=TokenResponse)
async def login(
    form: Annotated[OAuth2PasswordRequestForm, Depends()],
    auth: AuthServiceDep,
    settings: AuthSettingsDep,
) -> JSONResponse:
    """Sign in with login and password.

    Form fields ``username`` and ``password`` (OAuth2 password flow, as Swagger's
    Authorize dialog sends them). Answers with an access token and sets the refresh cookie.
    """
    return _token_response(await auth.login(form.username, form.password), settings)


@auth_router.get("/registration")
async def registration(settings: AuthSettingsDep) -> RegistrationInfo:
    """Tell the registration form whether it needs an invite code."""
    return RegistrationInfo(invite_required=settings.registration_invite_required)


@auth_router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    responses={
        status.HTTP_400_BAD_REQUEST: {"description": "The invite code is missing, unknown or already used"},
        status.HTTP_409_CONFLICT: {"description": "The login or the Minecraft nick is taken"},
    },
)
async def register(
    body: RegisterRequest,
    auth: AuthServiceDep,
    settings: AuthSettingsDep,
    background: BackgroundTasks,
    whitelist: WhitelistSyncDep,
) -> JSONResponse:
    """Create an account and sign in with it.

    Answers like ``/login``: an access token in the body and the refresh cookie.
    409 with ``data.code`` = ``username_taken`` or ``nick_taken`` when one is taken.
    400 with ``data.code`` = ``invalid_invite`` when the invite code is missing,
    unknown or already used.
    """
    pair = await auth.register(body.username, body.password, body.mc_nick, body.invite_code)
    background.add_task(whitelist.sync)
    return _token_response(pair, settings, status_code=status.HTTP_201_CREATED)


@auth_router.post("/refresh", response_model=TokenResponse)
async def refresh(
    auth: AuthServiceDep,
    settings: AuthSettingsDep,
    refresh_token: RefreshCookie = None,
) -> JSONResponse:
    """Get a new access token with the refresh cookie; the cookie is replaced as well.

    401 when the browser is not signed in (any more).
    """
    try:
        pair = await auth.refresh(refresh_token)
    except AuthenticationError as error:
        return _signed_out(error, settings)
    return _token_response(pair, settings)


@auth_router.post("/run-token")
async def run_token(
    user: CurrentUserDep,
    _active: ActorDep,
    tokens: TokenServiceDep,
    settings: AuthSettingsDep,
    response: Response,
) -> RunTokenResponse:
    """Get a token for the student's program.

    It opens only ``/api/execute`` and ``/api/events``: the program can read it, and the code may be
    somebody else's. The page asks for a new one when the program's token has expired.
    """
    lifetime = timedelta(minutes=settings.access_token_minutes)
    response.headers["Cache-Control"] = "no-store"
    return RunTokenResponse(
        run_token=tokens.issue(user, lifetime, kind="run"), expires_in=int(lifetime.total_seconds())
    )


@auth_router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(
    auth: AuthServiceDep,
    settings: AuthSettingsDep,
    refresh_token: RefreshCookie = None,
) -> Response:
    """Sign out this browser: its refresh token stops working and the cookie is dropped."""
    await auth.logout(refresh_token)
    response = Response(status_code=status.HTTP_204_NO_CONTENT)
    response.delete_cookie(
        REFRESH_COOKIE, path=COOKIE_PATH, httponly=True, secure=settings.cookie_secure, samesite="strict"
    )
    return response


@auth_router.post(
    "/password",
    response_model=TokenResponse,
    responses={
        status.HTTP_400_BAD_REQUEST: {
            "model": ErrorResult,
            "description": "`data.code` = `wrong_password`: the current one is wrong",
        },
    },
)
async def change_password(
    body: PasswordChange,
    user: CurrentUserDep,
    auth: AuthServiceDep,
    settings: AuthSettingsDep,
) -> JSONResponse:
    """Change the signed-in user's own password.

    Revokes existing refresh tokens and returns a new token pair for this browser, just like ``/login``.
    Access tokens already issued expire on their original schedule.
    Wrong current passwords count as failed sign-ins (429).
    """
    return _token_response(
        await auth.change_password(int(user.id), body.current_password, body.new_password),
        settings,
    )


@auth_router.get("/me")
async def me(user: CurrentUserDep, session: DbDep) -> Profile:
    """Return the signed-in user, with the name an admin gave.

    Raises:
        AuthenticationError: The user no longer exists.
    """
    stored = await UserService(session).get(int(user.id))
    if stored is None or not stored.is_active:
        raise AuthenticationError("User is disabled")
    return Profile(
        id=str(stored.id),
        username=stored.username,
        mc_nick=stored.mc_nick,
        role=stored.role,
        name=stored.name,
        avatar=stored.avatar,
    )


@auth_router.put("/avatar")
async def change_avatar(body: AvatarChoice, user: CurrentUserDep, session: DbDep) -> AvatarChoice:
    """Choose a school icon for the signed-in user's own account."""
    await UserService(session).set_avatar(int(user.id), body.avatar)
    return body
