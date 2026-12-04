"""Bodies of the sign-in endpoints."""

from typing import Literal

from pydantic import BaseModel


class UserInfo(BaseModel):
    """The signed-in user.

    Attributes:
        id: User id.
        username: Login.
        mc_nick: Minecraft nick; player commands act on this player.
    """

    id: str
    username: str
    mc_nick: str


class TokenResponse(BaseModel):
    """An access token, in the OAuth2 shape Swagger expects.

    The refresh token is not in the body: it comes in the HttpOnly cookie.

    Attributes:
        access_token: JWT for ``Authorization: Bearer``.
        token_type: Always ``bearer``.
        expires_in: Seconds the access token is valid.
        user: Whom the token belongs to.
    """

    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int
    user: UserInfo
