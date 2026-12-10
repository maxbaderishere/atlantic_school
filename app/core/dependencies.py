"""FastAPI dependencies shared by every module.

The objects themselves are created by the lifespan in ``main.py`` and kept in
``app.state``; tests replace these functions through ``dependency_overrides``.
Each module keeps its own dependencies in its ``dependencies.py``.
"""

from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession


async def get_db(request: Request) -> AsyncIterator[AsyncSession]:
    """Open a database session for the request and close it afterwards.

    Args:
        request: The incoming request, used to reach the application state.

    Yields:
        A session from ``app.state.sessionmaker``; the code that uses it commits.
    """
    async with request.app.state.sessionmaker() as session:
        yield session


DbDep = Annotated[AsyncSession, Depends(get_db)]
