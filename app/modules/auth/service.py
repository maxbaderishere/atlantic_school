"""Sign-in, token refresh and sign-out.

A sign-in gives two tokens:

- an **access token**: a JWT valid for minutes, sent in ``Authorization: Bearer``;
- a **refresh token**: a random string valid for weeks, kept by the browser in an
  HttpOnly cookie, and only its SHA-256 in the database.

Each refresh replaces the refresh token with a new one (rotation). If an
already replaced token comes back later than the grace period, someone holds a
copy, and the whole sign-in (token family) is revoked.
"""

import hashlib
import logging
import secrets
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import AuthSettings
from app.core.exceptions import (
    AuthenticationError,
    InvalidInviteError,
    UserExistsError,
    WrongPasswordError,
)
from app.modules.auth.invite_repository import InviteRepository
from app.modules.auth.invites import hash_invite
from app.modules.auth.login_guard import LoginGuard
from app.modules.auth.passwords import hash_password, needs_rehash, verify_password
from app.modules.auth.refresh_token_repository import RefreshTokenRepository
from app.modules.auth.tokens import TokenService, User
from app.modules.users.models import Avatar, UserModel
from app.modules.users.repository import UserRepository
from app.modules.users.roles import Role
from app.modules.users.service import UserService, normalize_username

logger = logging.getLogger(__name__)

_WRONG_CREDENTIALS = "Wrong username or password"
_SIGNED_OUT = "Signed out: sign in again"


@dataclass(frozen=True, slots=True)
class TokenPair:
    """Tokens of a sign-in or a refresh.

    Attributes:
        access_token: The JWT for ``Authorization: Bearer``.
        access_expires_in: Seconds the access token is valid.
        refresh_token: The new refresh token, for the cookie.
        refresh_expires_in: Seconds the refresh token is valid.
        user: Whom the tokens belong to.
        username: The user's login.
        role: The user's role when the tokens were issued.
        avatar: School icon for the signed-in page header.
    """

    access_token: str
    access_expires_in: int
    refresh_token: str
    refresh_expires_in: int
    user: User
    username: str
    role: Role
    avatar: Avatar | None


def hash_token(token: str) -> str:
    """Return the SHA-256 of a refresh token, as stored in the database."""
    return hashlib.sha256(token.encode()).hexdigest()


def _utc(moment: datetime) -> datetime:
    """Treat a naive time as UTC: SQLite returns times without the zone."""
    return moment if moment.tzinfo else moment.replace(tzinfo=UTC)


class AuthService:
    """Signs users in, refreshes and revokes their tokens. Commits its own changes."""

    def __init__(
        self, session: AsyncSession, tokens: TokenService, settings: AuthSettings, guard: LoginGuard
    ) -> None:
        """Store the collaborators.

        Args:
            session: The request's database session.
            tokens: Issues access tokens.
            settings: Token lifetimes and limits.
            guard: Locks a username after repeated failures.
        """
        self._session = session
        self._users = UserRepository(session)
        self._refresh_tokens = RefreshTokenRepository(session)
        self._tokens = tokens
        self._settings = settings
        self._guard = guard

    async def login(self, username: str, password: str) -> TokenPair:
        """Check the login and password and start a sign-in.

        Raises:
            LoginThrottledError: Too many recent failures for this login.
            AuthenticationError: Wrong login or password, or the user is disabled.
        """
        username = normalize_username(username)
        await self._guard.check(username)

        user = await self._users.get_by_username(username, for_update=True)
        valid = verify_password(user.password_hash if user else None, password)
        if user is None or not valid or not user.is_active:
            await self._guard.failed(username)
            raise AuthenticationError(_WRONG_CREDENTIALS)

        await self._guard.succeeded(username)
        if needs_rehash(user.password_hash):
            user.password_hash = hash_password(password)
        pair = await self._issue(user, family=uuid.uuid4().hex)
        await self._session.commit()
        logger.info("User %s signed in", user.username)
        return pair

    async def register(
        self, username: str, password: str, mc_nick: str, invite_code: str | None
    ) -> TokenPair:
        """Create a user and sign them in at once.

        With ``registration_invite_required`` the invite code is claimed first. The
        claim is committed together with the new user (``create_user`` commits). If
        ``create_user`` raises, nothing was committed and the request's session rolls
        the claim back on close, so the code stays free.

        Args:
            username: The new login.
            password: The new password.
            mc_nick: The Minecraft nick.
            invite_code: The invite code; ignored when invites are not required.

        Raises:
            InvalidInviteError: The code is missing, unknown or already used.
            ValueError: The login, password or nick is not valid.
            UserExistsError: The login or the nick is taken.
        """
        invite_id: int | None = None
        if self._settings.registration_invite_required:
            if not invite_code or not invite_code.strip():
                raise InvalidInviteError("Registration needs an invite code")
            invite_id = await InviteRepository(self._session).claim(
                hash_invite(invite_code), datetime.now(UTC)
            )
            if invite_id is None:
                raise InvalidInviteError("This invite code is not valid or already used")

        user = await UserService(self._session).create_user(username, password, mc_nick)
        if invite_id is not None:
            await InviteRepository(self._session).set_used_by(invite_id, user.id)
        pair = await self._issue(user, family=uuid.uuid4().hex)
        await self._session.commit()
        logger.info("User %s registered with nick %s", user.username, user.mc_nick)
        return pair

    async def change_password(self, user_id: int, current: str, new: str) -> TokenPair:
        """Change the password, revoke existing refresh tokens, and issue a new pair.

        Args:
            user_id: The signed-in user.
            current: The password used until now, as typed.
            new: The new password, already checked against the rules.

        Raises:
            AuthenticationError: The user is gone or disabled.
            LoginThrottledError: Too many wrong passwords; counted together with failed sign-ins.
            WrongPasswordError: The current password is wrong.
        """
        user = await self._confirmed(user_id, current)
        user.password_hash = hash_password(new)
        await self._refresh_tokens.revoke_user(user.id, datetime.now(UTC))
        pair = await self._issue(user, family=uuid.uuid4().hex)
        await self._session.commit()
        logger.info("User %s changed the password", user.username)
        return pair

    async def change_username(self, user_id: int, current: str, username: str) -> UserModel:
        """Change the login. Sign-ins go on: they know the user by id.

        Args:
            user_id: The signed-in user.
            current: The password of the account, as typed.
            username: The new login, already checked against the rules and in lower case.

        Raises:
            AuthenticationError: The user is gone or disabled.
            LoginThrottledError: Too many wrong passwords; counted together with failed sign-ins.
            WrongPasswordError: The password is wrong.
            UserExistsError: Somebody else has this login.
        """
        user = await self._confirmed(user_id, current)
        if username == user.username:
            return user
        if await self._users.username_taken(username):
            raise UserExistsError("This login is already taken", code="username_taken")
        user.username = username
        try:
            await self._session.commit()
        except IntegrityError as err:
            # Someone took the login between the check and the commit
            await self._session.rollback()
            raise UserExistsError("This login is already taken", code="username_taken") from err
        logger.info("User %s changed the login", user.id)
        return user

    async def change_email(self, user_id: int, current: str, email: str) -> UserModel:
        """Change the email of the account.

        Args:
            user_id: The signed-in user.
            current: The password of the account, as typed.
            email: The new address.

        Raises:
            AuthenticationError: The user is gone or disabled.
            LoginThrottledError: Too many wrong passwords; counted together with failed sign-ins.
            WrongPasswordError: The password is wrong.
        """
        user = await self._confirmed(user_id, current)
        user.email = email
        await self._session.commit()
        logger.info("User %s changed the email", user.id)
        return user

    async def refresh(self, refresh_token: str | None) -> TokenPair:
        """Replace a refresh token with a new pair of tokens.

        Raises:
            AuthenticationError: The token is missing, unknown, used up, revoked or
                expired, or the user is disabled.
        """
        if not refresh_token:
            raise AuthenticationError(_SIGNED_OUT)
        token_hash = hash_token(refresh_token)
        user_id = await self._refresh_tokens.owner_id(token_hash)
        if user_id is None:
            raise AuthenticationError(_SIGNED_OUT)
        # Lock in the same order as a password change so rotation cannot create
        # a token that escapes revocation.
        user = await self._users.get_for_update(user_id)
        if user is None or not user.is_active:
            raise AuthenticationError(_SIGNED_OUT)
        stored = await self._refresh_tokens.get_for_update(token_hash)
        if stored is None:
            raise AuthenticationError(_SIGNED_OUT)
        now = datetime.now(UTC)

        if stored.revoked_at is not None:
            grace = timedelta(seconds=self._settings.refresh_reuse_grace_seconds)
            if now - _utc(stored.revoked_at) > grace:
                logger.warning("Refresh token of user %s reused: revoking the sign-in", stored.user_id)
                await self._refresh_tokens.revoke_family(stored.family, now)
                await self._session.commit()
            raise AuthenticationError(_SIGNED_OUT)

        if _utc(stored.expires_at) <= now:
            raise AuthenticationError(_SIGNED_OUT)
        stored.revoked_at = now
        pair = await self._issue(user, family=stored.family)
        await self._session.commit()
        return pair

    async def logout(self, refresh_token: str | None) -> None:
        """End the sign-in the refresh token belongs to; an unknown token is ignored."""
        if not refresh_token:
            return
        stored = await self._refresh_tokens.get_for_update(hash_token(refresh_token))
        if stored is not None:
            await self._refresh_tokens.revoke_family(stored.family, datetime.now(UTC))
            await self._session.commit()

    async def _confirmed(self, user_id: int, current: str) -> UserModel:
        """Return the signed-in user, locked, once the current password proves it is them.

        Raises:
            AuthenticationError: The user is gone or disabled.
            LoginThrottledError: Too many wrong passwords; counted together with failed sign-ins.
            WrongPasswordError: The password is wrong.
        """
        user = await self._users.get_for_update(user_id)
        if user is None or not user.is_active:
            raise AuthenticationError("User is disabled")
        await self._guard.check(user.username)
        if not verify_password(user.password_hash, current):
            await self._guard.failed(user.username)
            raise WrongPasswordError("The current password is wrong")
        await self._guard.succeeded(user.username)
        return user

    async def _issue(self, user: UserModel, family: str) -> TokenPair:
        """Create an access token and store a new refresh token of the family."""
        principal = User(id=str(user.id), nick=user.mc_nick, public_id=str(user.public_id))
        access_lifetime = timedelta(minutes=self._settings.access_token_minutes)
        refresh_lifetime = timedelta(days=self._settings.refresh_token_days)

        refresh_token = secrets.token_urlsafe(32)
        await self._refresh_tokens.add(
            user_id=user.id,
            token_hash=hash_token(refresh_token),
            family=family,
            expires_at=datetime.now(UTC) + refresh_lifetime,
        )
        return TokenPair(
            access_token=self._tokens.issue(principal, access_lifetime),
            access_expires_in=int(access_lifetime.total_seconds()),
            refresh_token=refresh_token,
            refresh_expires_in=int(refresh_lifetime.total_seconds()),
            user=principal,
            username=user.username,
            role=user.role,
            avatar=user.avatar,
        )
