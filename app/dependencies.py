"""FastAPI dependencies shared by the routers."""

from typing import Annotated

from fastapi import Depends, Request

from app.services.dispatcher import CommandDispatcher


def get_dispatcher(request: Request) -> CommandDispatcher:
    """Return the command dispatcher created at application startup.

    Args:
        request: The incoming request, used to reach the application state.

    Returns:
        The dispatcher stored in ``app.state.dispatcher`` by the lifespan.
    """
    return request.app.state.dispatcher


DispatcherDep = Annotated[CommandDispatcher, Depends(get_dispatcher)]
