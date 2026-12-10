"""FastAPI dependencies of the users module."""

from typing import Annotated

from fastapi import Depends, Request

from app.modules.users.whitelist import WhitelistSync


def get_whitelist_sync(request: Request) -> WhitelistSync:
    """Return the whitelist sync created at application startup."""
    return request.app.state.whitelist


WhitelistSyncDep = Annotated[WhitelistSync, Depends(get_whitelist_sync)]
