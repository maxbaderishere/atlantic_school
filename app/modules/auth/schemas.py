"""Bodies of the sign-in endpoints."""

from datetime import UTC, date, datetime
from typing import Annotated, Literal, Self

from pydantic import (
    AfterValidator,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    field_validator,
    model_validator,
)

from app.core.schemas import EmailAddress
from app.modules.auth.passwords import MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH
from app.modules.auth.tokens import NICK_PATTERN
from app.modules.users.models import Avatar, Gender
from app.modules.users.roles import Role
from app.modules.users.schemas import PersonName
from app.modules.users.service import USERNAME_PATTERN, normalize_username

MIN_BIRTH_DATE = date(1900, 1, 1)


def _normalized(value: object) -> object:
    return normalize_username(value) if isinstance(value, str) else value


def _birth_date(value: date) -> date:
    if not MIN_BIRTH_DATE <= value <= datetime.now(UTC).date():
        raise ValueError("the date of birth must be between 1900-01-01 and today")
    return value


Username = Annotated[str, BeforeValidator(_normalized), Field(pattern=f"^{USERNAME_PATTERN.pattern}$")]
"""A login as typed in a form; read in lower case and without spaces around it."""

BirthDate = Annotated[date, AfterValidator(_birth_date)]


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

    username: Username
    password: Annotated[str, Field(min_length=MIN_PASSWORD_LENGTH, max_length=MAX_PASSWORD_LENGTH)]
    mc_nick: Annotated[str, Field(pattern=f"^{NICK_PATTERN.pattern}$")]
    invite_code: Annotated[str | None, Field(max_length=32)] = None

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
        name: Real name; null until an admin or the user gives it.
        birth_date: Date of birth; null until given.
        gender: ``boy`` or ``girl``; null until given.
        email: Address of the family; null until given.
    """

    name: str | None
    birth_date: date | None
    gender: Gender | None
    email: str | None


class ProfileUpdate(BaseModel):
    """What changes in the own profile; what is absent stays, null clears.

    Attributes:
        name: The real name, 1-64 characters, trimmed.
        birth_date: Date of birth, not in the future.
        gender: ``boy`` or ``girl``.
    """

    model_config = ConfigDict(extra="forbid")

    name: PersonName | None = None
    birth_date: BirthDate | None = None
    gender: Gender | None = None

    @model_validator(mode="after")
    def _not_empty(self) -> Self:
        if not self.model_fields_set:
            raise ValueError("change at least one of name, birth_date, gender")
        return self


class UsernameChange(BaseModel):
    """A new login for the signed-in user.

    Attributes:
        current_password: The password of the account.
        username: The new login, by the rules of registration.
    """

    model_config = ConfigDict(extra="forbid")

    current_password: Annotated[str, Field(max_length=MAX_PASSWORD_LENGTH)]
    username: Username


class EmailChange(BaseModel):
    """A new email of the signed-in user.

    Attributes:
        current_password: The password of the account.
        email: The new address; no letter is sent to confirm it.
    """

    model_config = ConfigDict(extra="forbid")

    current_password: Annotated[str, Field(max_length=MAX_PASSWORD_LENGTH)]
    email: EmailAddress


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
