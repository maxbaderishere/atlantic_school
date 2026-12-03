"""FastAPI application that controls a Minecraft server over RCON."""

from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.config import Settings
from app.exception_handlers import register_exception_handlers
from app.infrastructure.rcon import RconClient
from app.routers.commands_router import commands_router
from app.services.dispatcher import CommandDispatcher
from app.services.world import WorldService


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Create the RCON client and dispatcher on startup, close the client on shutdown.

    Args:
        app: The FastAPI application; the dispatcher is stored in its state.
    """
    settings = Settings()
    mc = RconClient(
        host=settings.rcon_host,
        port=settings.rcon_port,
        password=settings.rcon_password.get_secret_value(),
    )
    app.state.dispatcher = CommandDispatcher(
        services={
            "world": WorldService(mc),
        })
    yield
    await mc.close()


app = FastAPI(lifespan=lifespan)
register_exception_handlers(app)


app.include_router(router=commands_router)
