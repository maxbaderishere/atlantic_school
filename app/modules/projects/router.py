"""Saved programs of the signed-in user: Python files and McConstructor blocks.

Every endpoint acts on the user from the access token; another user's project is 404.
"""

from typing import Annotated

from fastapi import APIRouter, Path, Response, status

from app.core.schemas import ErrorResponses
from app.modules.projects.dependencies import ProjectServiceDep
from app.modules.projects.schemas import (
    Project,
    ProjectCreate,
    ProjectLanguage,
    ProjectSummary,
    ProjectUpdate,
    PythonProjectRules,
)

projects_router = APIRouter(tags=["projects"], prefix="/api/projects")

_NOT_FOUND: ErrorResponses = {
    status.HTTP_404_NOT_FOUND: {"description": "The user has no project with this id"}
}
_CONFLICT: ErrorResponses = {
    status.HTTP_409_CONFLICT: {
        "description": "`data.code` = `name_taken`: the name is taken; `too_many_projects`: the limit is reached; "
        "`project_changed`: the project was saved from elsewhere since `revision`",
    }
}

ProjectId = Annotated[int, Path(ge=1)]


@projects_router.get("")
async def list_projects(
    projects: ProjectServiceDep, language: ProjectLanguage | None = None
) -> list[ProjectSummary]:
    """List the user's projects without their data, the latest changed first.

    ``language`` keeps only the projects of one language.
    """
    return [ProjectSummary.model_validate(project) for project in await projects.list(language)]


@projects_router.get("/python-rules")
async def python_project_rules() -> PythonProjectRules:
    """What a Python project's files may be: names, reserved modules and limits.

    Needs no sign-in: the IDE checks a new file name before it saves.
    """
    return PythonProjectRules()


@projects_router.post("", status_code=status.HTTP_201_CREATED, responses=_CONFLICT)
async def create_project(body: ProjectCreate, projects: ProjectServiceDep) -> Project:
    """Save a new project. Its language is ``data.format``."""
    return Project.model_validate(await projects.create(body))


@projects_router.get("/{project_id}", responses=_NOT_FOUND)
async def get_project(project_id: ProjectId, projects: ProjectServiceDep) -> Project:
    """Return a project with its data."""
    return Project.model_validate(await projects.get(project_id))


@projects_router.patch("/{project_id}", responses=_NOT_FOUND | _CONFLICT)
async def update_project(project_id: ProjectId, body: ProjectUpdate, projects: ProjectServiceDep) -> Project:
    """Rename a project and/or replace its data. New data must be of the project's language.

    New data comes with the ``revision`` it was made from; when the project has changed
    since, it is refused with 409 ``project_changed``. The answer has the new revision.
    """
    return Project.model_validate(await projects.update(project_id, body))


@projects_router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT, responses=_NOT_FOUND)
async def delete_project(project_id: ProjectId, projects: ProjectServiceDep) -> Response:
    """Delete a project."""
    await projects.delete(project_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
