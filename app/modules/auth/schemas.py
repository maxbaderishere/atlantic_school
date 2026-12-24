"""Bodies of the sign-in endpoints."""

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.modules.auth.passwords import MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH
from app.modules.auth.tokens import NICK_PATTERN
from app.modules.users.models import Avatar
from app.modules.users.roles import Role
from app.modules.users.service import USERNAME_PATTERN, normalize_username


class RegisterRequest(BaseModel):
    """A new user; the same rules as ``python -m app.cli create-user``.

    Attributes:
        username: Login, 3-32 of ``a-z 0-9 _ . -``; stored in lower case.
        password: Password, 6-128 characters.
        mc_nick: Minecraft nick, 3-16 letters, digits or ``_``.
        invite_code: Single-use invite code; required unless
            REGISTRATION_INVITE_REQUIRED is false.
    """

    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={
            "examples": [
                {
                    "username": "maks",
                    "password": "correct-horse",
                    "mc_nick": "Steve",
                    "invite_code": "ABCD-EFGH",
                }
            ],
        },
    )

    username: Annotated[str, Field(pattern=f"^{USERNAME_PATTERN.pattern}$")]
    password: Annotated[str, Field(min_length=MIN_PASSWORD_LENGTH, max_length=MAX_PASSWORD_LENGTH)]
    mc_nick: Annotated[str, Field(pattern=f"^{NICK_PATTERN.pattern}$")]
    invite_code: Annotated[str | None, Field(max_length=32)] = None

    @field_validator("username", mode="before")
    @classmethod
    def _normalize(cls, value: object) -> object:
        return normalize_username(value) if isinstance(value, str) else value

    @field_validator("mc_nick", mode="before")
    @classmethod
    def _strip(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value


class RegistrationInfo(BaseModel):
    """What the registration form must ask for.

    Attributes:
        invite_required: Registration needs an invite code
            (REGISTRATION_INVITE_REQUIRED); the form hides the field otherwise.
    """

    invite_required: bool


class AvatarChoice(BaseModel):
    """One of the school's built-in profile pictures."""

    model_config = ConfigDict(extra="forbid")
    avatar: Avatar


class UserInfo(BaseModel):
    """The signed-in user.

    Attributes:
        id: User id.
        username: Login.
        mc_nick: Minecraft nick; player commands act on this player.
        role: ``student``, ``teacher`` or ``admin``; the front end only hides what the role may not use.
        avatar: The selected school icon, omitted until the user picks one.
    """

    id: str
    username: str
    mc_nick: str
    role: Role
    avatar: Avatar | None = Field(default=None, exclude_if=lambda value: value is None)


class Profile(UserInfo):
    """The signed-in user as the personal account shows them.

    Attributes:
        name: Real name, set only by an admin; null until then.
    """

    name: str | None


class PasswordChange(BaseModel):
    """A new password for the signed-in user.

    Attributes:
        current_password: The password used until now.
        new_password: The new one, 6-128 characters.
    """

    model_config = ConfigDict(extra="forbid")

    current_password: Annotated[str, Field(max_length=MAX_PASSWORD_LENGTH)]
    new_password: Annotated[str, Field(min_length=MIN_PASSWORD_LENGTH, max_length=MAX_PASSWORD_LENGTH)]


class RunTokenResponse(BaseModel):
    """A token for the student's program.

    Attributes:
        run_token: JWT for ``Authorization: Bearer`` of ``/api/execute`` and ``/api/events`` only.
        expires_in: Seconds it is valid.
    """

    run_token: str
    expires_in: int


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
