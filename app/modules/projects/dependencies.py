"""FastAPI dependencies of the projects module."""

from typing import Annotated

from fastapi import Depends

from app.core.dependencies import DbDep
from app.modules.auth.dependencies import CurrentUserDep
from app.modules.projects.service import ProjectService


def get_project_service(user: CurrentUserDep, session: DbDep) -> ProjectService:
    """Return the project service of the signed-in user."""
    return ProjectService(session, int(user.id))


ProjectServiceDep = Annotated[ProjectService, Depends(get_project_service)]
