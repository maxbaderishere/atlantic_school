"""FastAPI application that controls a Minecraft server through the CodingSchoolBridge plugin."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.config import Settings
from app.exception_handlers import register_exception_handlers
from app.infrastructure.mc_client import McClient
from app.routers.commands_router import commands_router
from app.services.dispatcher import CommandDispatcher
from app.services.player import PlayerService
from app.services.world import WorldService


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Create the plugin client and dispatcher on startup, close the client on shutdown.

    The client connects on the first command, so the API starts even while
    the Minecraft server is still booting.

    Args:
        app: The FastAPI application; the dispatcher is stored in its state.
    """
    settings = Settings()
    plugin = McClient(
        url=settings.plugin_url,
        token=settings.plugin_token.get_secret_value(),
        timeout=settings.plugin_timeout,
    )
    app.state.dispatcher = CommandDispatcher(
        services={
            "world": WorldService(plugin),
            "player": PlayerService(plugin),
        })
    yield
    await plugin.close()


app = FastAPI(lifespan=lifespan)
register_exception_handlers(app)


app.include_router(router=commands_router)
