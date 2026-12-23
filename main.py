"""FastAPI application that controls a Minecraft server through the McIde plugin."""

import asyncio
import contextlib
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from redis.asyncio import Redis

from app.core.config import AuthSettings, DatabaseSettings, PaymentSettings, Settings, from_env, limits
from app.core.db.session import create_engine, create_sessionmaker, init_db
from app.core.errors import ERROR_RESPONSES
from app.core.exception_handlers import register_exception_handlers
from app.core.isolation import IsolationMiddleware
from app.infrastructure.mc_client import McClient
from app.modules.auth.login_guard import LoginGuard
from app.modules.auth.router import auth_router
from app.modules.auth.tokens import TokenService
from app.modules.balance.router import my_balance_router, people_balance_router
from app.modules.execution.assets.bundle import pylib_assets
from app.modules.execution.assets.router import assets_router
from app.modules.execution.dispatcher import CommandDispatcher
from app.modules.execution.events import PlayerEvents
from app.modules.execution.queue_limiter import RedisQueueLimiter
from app.modules.execution.router import commands_router
from app.modules.execution.services.player import PlayerService
from app.modules.execution.services.world import WorldService
from app.modules.gallery.router import gallery_router
from app.modules.pages.router import frontend_router
from app.modules.pages.web_router import web_router
from app.modules.payments.providers.registry import create_providers
from app.modules.payments.router import my_payments_router, payments_router
from app.modules.payments.watch import PaymentWatch
from app.modules.people.router import people_router
from app.modules.plots.assignment import PlotAssignment
from app.modules.plots.reset import PlotReset
from app.modules.plots.router import plot_router
from app.modules.progress.router import my_progress_router
from app.modules.projects.router import projects_router
from app.modules.schedule.classroom_router import classroom_router
from app.modules.schedule.lessons_router import lessons_router
from app.modules.schedule.my_router import my_lessons_router
from app.modules.schedule.router import groups_router
from app.modules.users.whitelist import WhitelistSync
from app.openapi_spec import install as install_valid_openapi

QUEUE_ENTRY_TTL_FACTOR = 2
"""A queue place older than this many plugin timeouts is stale: its request is long over."""


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Create the clients and services on startup, close the clients on shutdown.

    The plugin client and Redis connect on first use, so the API starts even
    while the Minecraft server or Redis are still booting. The database is
    reached at startup to create the missing tables, so it must be up.

    Args:
        app: The FastAPI application; the services are stored in its state.
    """
    settings = from_env(Settings)
    auth = from_env(AuthSettings)
    payments = from_env(PaymentSettings)
    payment_providers = create_providers(payments, https=auth.cookie_secure)
    # mc.zip, mcide.zip and the mc manifest from pylib/: a broken module stops the start, not a page
    pylib_assets()

    plugin = McClient(
        url=settings.plugin_url,
        token=settings.plugin_token.get_secret_value(),
        timeout=settings.plugin_timeout,
    )
    redis = Redis.from_url(settings.redis_url)
    engine = create_engine(from_env(DatabaseSettings).database_url.get_secret_value())
    await init_db(engine)
    app.state.sessionmaker = create_sessionmaker(engine)

    app.state.auth_settings = auth
    app.state.classroom_token = settings.plugin_token.get_secret_value()
    app.state.tokens = TokenService(auth.jwt_secret.get_secret_value())
    app.state.login_guard = LoginGuard(redis, auth.login_max_failures, auth.login_lock_seconds)
    app.state.queue_limiter = RedisQueueLimiter(
        redis,
        max_size=limits.max_queue_size,
        entry_ttl=settings.plugin_timeout * QUEUE_ENTRY_TTL_FACTOR,
        retry_after=settings.queue_retry_after,
    )
    app.state.dispatcher = CommandDispatcher(
        services={
            "world": WorldService(plugin),
            "player": PlayerService(plugin),
        }
    )
    app.state.plot_reset = PlotReset(
        plugin,
        redis,
        cooldown=settings.plot_reset_cooldown,
        timeout=settings.plot_reset_timeout,
    )
    assignment = PlotAssignment(app.state.sessionmaker, plugin)
    app.state.player_events = PlayerEvents()
    app.state.payment_providers = payment_providers
    app.state.site_url = payments.site_url

    async def handle_event(name: str, data: dict) -> None:
        if name == "player.action":
            app.state.player_events.publish(data)
        else:
            await assignment.handle(name, data)

    plugin.set_event_handler(handle_event)
    whitelist = WhitelistSync(app.state.sessionmaker, plugin)
    app.state.whitelist = whitelist
    plugin.set_connect_handler(whitelist.sync)
    watch = PaymentWatch(app.state.sessionmaker, payment_providers, payments.site_url)
    background = [
        asyncio.create_task(plugin.keep_connected(settings.plugin_reconnect_seconds)),
        asyncio.create_task(watch.run(payments.payments_check_seconds)),
    ]
    yield
    for task in background:
        task.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await task
    await plugin.close()
    await redis.aclose()
    await engine.dispose()


# persistAuthorization: Swagger keeps the token after a page reload
# responses: every operation documents the error body and its codes (app/core/errors.py)
app = FastAPI(
    lifespan=lifespan, swagger_ui_parameters={"persistAuthorization": True}, responses=ERROR_RESPONSES
)
app.add_middleware(IsolationMiddleware)
register_exception_handlers(app)
install_valid_openapi(app)


app.include_router(router=auth_router)
app.include_router(router=commands_router)
app.include_router(router=plot_router)
app.include_router(router=projects_router)
app.include_router(router=gallery_router)
app.include_router(router=people_router)
app.include_router(router=groups_router)
app.include_router(router=lessons_router)
app.include_router(router=classroom_router)
app.include_router(router=my_lessons_router)
app.include_router(router=my_balance_router)
app.include_router(router=my_progress_router)
app.include_router(router=people_balance_router)
app.include_router(router=my_payments_router)
app.include_router(router=payments_router)
app.include_router(router=frontend_router)
app.include_router(router=assets_router)
app.include_router(router=web_router)
