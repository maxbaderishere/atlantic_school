from typing import Annotated

from fastapi import Depends, Request

from app.services.dispatcher import CommandDispatcher


def get_dispatcher(request: Request) -> CommandDispatcher:
    return request.app.state.dispatcher


DispatcherDep = Annotated[CommandDispatcher, Depends(get_dispatcher)]