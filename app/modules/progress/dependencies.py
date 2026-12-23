"""FastAPI dependencies of the progress module."""

from typing import Annotated

from fastapi import Depends

from app.core.dependencies import DbDep
from app.modules.progress.service import ProgressService


def get_progress_service(session: DbDep) -> ProgressService:
    """Return the progress service of the request's session."""
    return ProgressService(session)


ProgressServiceDep = Annotated[ProgressService, Depends(get_progress_service)]
