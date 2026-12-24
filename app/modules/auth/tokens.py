"""Access tokens: a short-lived signed JWT names the user and their Minecraft nick.

The user gets one by signing in (``app/modules/auth/service.py``) and a new one with the
refresh token. The IDE is bound to one user. Every command runs on behalf of that user: player
commands act on the user's own player, and the plugin queues the command under
the user's public id.

The student's program gets a token of its own, a **run token**: it is accepted only where game
commands run. The program can read it, so it must not open the account of whoever runs the code.
"""

import re
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Literal

import jwt

from app.core.exceptions import AuthenticationError

ALGORITHM = "HS256"
"""Signature algorithm of the tokens: a shared secret, the API both issues and checks them."""

NICK_PATTERN = re.compile(r"[A-Za-z0-9_]{3,16}")
"""A Minecraft nick: 3 to 16 letters, digits or underscores."""

_NICK_CLAIM = "nick"
_PUBLIC_ID_CLAIM = "pid"
_TYPE_CLAIM = "type"

type TokenKind = Literal["access", "run"]
"""``access`` opens the whole API for the user, ``run`` only the game commands."""


@dataclass(frozen=True, slots=True)
class User:
    """The user a token belongs to.

    Attributes:
        id: Id of the user in the school database.
        nick: The user's Minecraft nick; player commands act on this player.
        public_id: Id the Minecraft side knows the user by: the plugin queues the
            user's commands and marks the user's entities with it. Random, so the
            world's data does not carry the database id.
    """

    id: str
    nick: str
    public_id: str

    def __post_init__(self) -> None:
        """Check the fields, so a token can never name an invalid player.

        Raises:
            ValueError: An id is empty or the nick is not a Minecraft nick.
        """
        if not self.id:
            raise ValueError("user id must not be empty")
        if not self.public_id:
            raise ValueError("public id must not be empty")
        if not NICK_PATTERN.fullmatch(self.nick):
            raise ValueError(f"'{self.nick}' is not a Minecraft nick (3-16 letters, digits or _)")


class TokenService:
    """Issues and checks access tokens signed with one secret."""

    def __init__(self, secret: str) -> None:
        """Store the signing key.

        Args:
            secret: Key that signs and checks the tokens.
        """
        self._secret = secret

    def issue(
        self, user: User, lifetime: timedelta, now: datetime | None = None, kind: TokenKind = "access"
    ) -> str:
        """Create a token for the user.

        Args:
            user: Whom the token names.
            lifetime: How long the token is valid.
            now: Issue time; the current time if None.
            kind: What the token opens.

        Returns:
            The encoded token.
        """
        issued = now or datetime.now(UTC)
        claims = {
            "sub": user.id,
            _NICK_CLAIM: user.nick,
            _PUBLIC_ID_CLAIM: user.public_id,
            _TYPE_CLAIM: kind,
            "iat": issued,
            "exp": issued + lifetime,
        }
        return jwt.encode(claims, self._secret, algorithm=ALGORITHM)

    def verify(self, token: str, kinds: tuple[TokenKind, ...] = ("access",)) -> User:
        """Check the token and return the user it names.

        Args:
            token: The encoded token from the ``Authorization`` header.
            kinds: The kinds accepted here; only access tokens by default.

        Returns:
            The user.

        Raises:
            AuthenticationError: The token is malformed, forged, expired or
                is of another kind or does not name a valid user.
        """
        try:
            claims = jwt.decode(
                token,
                self._secret,
                algorithms=[ALGORITHM],
                # A token issued before public ids existed has no pid: it is refused,
                # and the IDE gets a new one with the refresh cookie
                options={"require": ["sub", "exp", _NICK_CLAIM, _PUBLIC_ID_CLAIM, _TYPE_CLAIM]},
            )
        except jwt.ExpiredSignatureError as err:
            raise AuthenticationError("Access token has expired") from err
        except jwt.InvalidTokenError as err:
            raise AuthenticationError("Invalid access token") from err

        if claims[_TYPE_CLAIM] not in kinds:
            raise AuthenticationError("Invalid access token")
        try:
            return User(
                id=str(claims["sub"]),
                nick=str(claims[_NICK_CLAIM]),
                public_id=str(claims[_PUBLIC_ID_CLAIM]),
            )
        except ValueError as err:
            raise AuthenticationError("Invalid access token") from err
