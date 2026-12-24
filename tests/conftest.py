"""Shared fixtures: the app with a fake plugin, an in-memory Redis and a test signing key."""

from collections.abc import AsyncIterator, Iterator
from datetime import timedelta
from typing import Any

import pytest
from fakeredis.aioredis import FakeRedis
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from pydantic import SecretStr
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from app.core.config import AuthSettings
from app.core.db.session import init_db
from app.core.dependencies import get_db
from app.modules.auth.dependencies import get_auth_settings, get_login_guard, get_token_service
from app.modules.auth.login_guard import LoginGuard
from app.modules.auth.tokens import TokenService, User
from app.modules.execution.dependencies import get_dispatcher, get_queue_limiter
from app.modules.execution.dispatcher import CommandDispatcher
from app.modules.execution.queue_limiter import RedisQueueLimiter
from app.modules.execution.services.player import PlayerService
from app.modules.execution.services.world import WorldService
from app.modules.plots.dependencies import get_plot_lookup, get_plot_reset
from app.modules.plots.reset import PlotReset
from app.modules.plots.service import Plot
from app.modules.users.dependencies import get_whitelist_sync

SECRET = "test-secret-that-is-long-enough-for-hs256"
QUEUE_SIZE = 2
STEVE_PUBLIC_ID = "1d6f0a52-7c3e-4b8a-9f21-5e0c4d3b2a19"
LOGIN_MAX_FAILURES = 3
PLOT_RESET_COOLDOWN = 30
PLOT_RESET_TIMEOUT = 120.0


class FakePlots:
    """Stands in for ``PlotService``: answers with one plot and records who asked.

    Attributes:
        plot: The plot every user has; None for users without one.
        asked: The user ids ``plot_of`` was called with, in order.
    """

    def __init__(self) -> None:
        self.plot: Plot | None = Plot("plots", 1, 0)
        self.asked: list[int] = []

    async def plot_of(self, user_id: int) -> Plot | None:
        self.asked.append(user_id)
        return self.plot


class FakePlugin:
    """Stands in for ``McClient``: records the requests and answers as told.

    Attributes:
        calls: ``(action, args, owner)`` of every request, in order.
        players: The ``player`` (nick) of every request, in the same order.
        plots: The ``plot`` of every request, in the same order.
        timeouts: The ``timeout`` of every request, in the same order.
        data: What a request returns.
        error: Raised by a request instead of returning, if set.
    """

    def __init__(self) -> None:
        self.calls: list[tuple[str, dict[str, Any], str | None]] = []
        self.players: list[str | None] = []
        self.plots: list[dict[str, Any] | None] = []
        self.timeouts: list[float | None] = []
        self.data: dict[str, Any] = {}
        self.error: Exception | None = None

    async def request(
        self,
        action: str,
        args: dict[str, Any] | None = None,
        owner: str | None = None,
        player: str | None = None,
        plot: dict[str, Any] | None = None,
        timeout: float | None = None,
    ) -> dict[str, Any]:
        self.calls.append((action, args or {}, owner))
        self.timeouts.append(timeout)
        self.players.append(player)
        self.plots.append(plot)
        if self.error is not None:
            raise self.error
        return self.data


class FakeWhitelist:
    """Stands in for ``WhitelistSync``: counts the syncs.

    Attributes:
        synced: How many times ``sync`` ran.
    """

    def __init__(self) -> None:
        self.synced = 0

    async def sync(self) -> None:
        self.synced += 1


@pytest.fixture
def whitelist() -> FakeWhitelist:
    return FakeWhitelist()


@pytest.fixture
def tokens() -> TokenService:
    return TokenService(SECRET)


@pytest.fixture
def plugin() -> FakePlugin:
    return FakePlugin()


@pytest.fixture
def plots() -> FakePlots:
    return FakePlots()


@pytest.fixture
def redis() -> FakeRedis:
    return FakeRedis()


@pytest.fixture
def limiter(redis: FakeRedis) -> RedisQueueLimiter:
    return RedisQueueLimiter(redis, max_size=QUEUE_SIZE, entry_ttl=10.0, retry_after=1)


@pytest.fixture
def auth_settings() -> AuthSettings:
    return AuthSettings(
        jwt_secret=SecretStr(SECRET),
        login_max_failures=LOGIN_MAX_FAILURES,
        login_lock_seconds=60,
        refresh_reuse_grace_seconds=30,
        registration_invite_required=False,
        cookie_secure=False,
    )


@pytest.fixture
def guard(redis: FakeRedis, auth_settings: AuthSettings) -> LoginGuard:
    return LoginGuard(redis, auth_settings.login_max_failures, auth_settings.login_lock_seconds)


@pytest.fixture
async def engine() -> AsyncIterator[AsyncEngine]:
    """An in-memory SQLite database with the tables of the models."""
    db = create_async_engine("sqlite+aiosqlite://", poolclass=StaticPool)
    await init_db(db)
    yield db
    await db.dispose()


@pytest.fixture
def sessions(engine: AsyncEngine) -> async_sessionmaker[AsyncSession]:
    return async_sessionmaker(engine, expire_on_commit=False)


@pytest.fixture
async def session(sessions: async_sessionmaker[AsyncSession]) -> AsyncIterator[AsyncSession]:
    """A session for a test to prepare or inspect data."""
    async with sessions() as db:
        yield db


@pytest.fixture
def app(
    tokens: TokenService,
    plugin: FakePlugin,
    plots: FakePlots,
    whitelist: FakeWhitelist,
    limiter: RedisQueueLimiter,
    auth_settings: AuthSettings,
    guard: LoginGuard,
    sessions: async_sessionmaker[AsyncSession],
    redis: FakeRedis,
) -> Iterator[FastAPI]:
    """The real application with its dependencies replaced; the lifespan does not run."""
    from main import app as application

    async def session_override() -> AsyncIterator[AsyncSession]:
        async with sessions() as db:
            yield db

    dispatcher = CommandDispatcher(
        services={
            "world": WorldService(plugin),
            "player": PlayerService(plugin),
        }
    )
    application.dependency_overrides[get_dispatcher] = lambda: dispatcher
    application.dependency_overrides[get_token_service] = lambda: tokens
    application.dependency_overrides[get_queue_limiter] = lambda: limiter
    application.dependency_overrides[get_auth_settings] = lambda: auth_settings
    application.dependency_overrides[get_login_guard] = lambda: guard
    application.dependency_overrides[get_db] = session_override
    application.dependency_overrides[get_plot_lookup] = lambda: plots
    application.dependency_overrides[get_whitelist_sync] = lambda: whitelist
    plot_reset = PlotReset(plugin, redis, cooldown=PLOT_RESET_COOLDOWN, timeout=PLOT_RESET_TIMEOUT)
    application.dependency_overrides[get_plot_reset] = lambda: plot_reset
    yield application
    application.dependency_overrides.clear()


@pytest.fixture
async def client(app: FastAPI) -> AsyncIterator[AsyncClient]:
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as http:
        yield http


@pytest.fixture
def user() -> User:
    return User(id="7", nick="Steve", public_id=STEVE_PUBLIC_ID)


@pytest.fixture
def auth(tokens: TokenService, user: User) -> dict[str, str]:
    """Headers of a signed-in IDE."""
    return {"Authorization": f"Bearer {tokens.issue(user, timedelta(hours=1))}"}
