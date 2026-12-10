"""FastAPI dependencies of code execution: the dispatcher and the queue limiter."""

from typing import Annotated

from fastapi import Depends, Request

from app.modules.execution.dispatcher import CommandDispatcher
from app.modules.execution.queue_limiter import QueueLimiter


def get_dispatcher(request: Request) -> CommandDispatcher:
    """Return the command dispatcher created at application startup.

    Args:
        request: The incoming request, used to reach the application state.

    Returns:
        The dispatcher stored in ``app.state.dispatcher`` by the lifespan.
    """
    return request.app.state.dispatcher


def get_queue_limiter(request: Request) -> QueueLimiter:
    """Return the queue limiter created at application startup.

    Args:
        request: The incoming request, used to reach the application state.

    Returns:
        The limiter stored in ``app.state.queue_limiter`` by the lifespan.
    """
    return request.app.state.queue_limiter


DispatcherDep = Annotated[CommandDispatcher, Depends(get_dispatcher)]
QueueLimiterDep = Annotated[QueueLimiter, Depends(get_queue_limiter)]
