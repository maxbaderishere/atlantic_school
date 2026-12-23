"""People of the school for the admin: the list, names, and making or unmaking teachers."""

from fastapi import APIRouter, status

from app.core.schemas import ErrorResponses, PathId
from app.modules.auth.dependencies import AdminDep
from app.modules.people.dependencies import PeopleServiceDep
from app.modules.people.schemas import PersonUpdate
from app.modules.users.roles import Role
from app.modules.users.schemas import Person

people_router = APIRouter(tags=["people"], prefix="/api/people")

_CONFLICT: ErrorResponses = {
    status.HTTP_409_CONFLICT: {
        "description": "`data.code` = `admin_role`: an admin's role changes only from the command line; "
        "`role_in_use`: `data.groups` and `data.lessons` say what holds the role",
    }
}


@people_router.get("")
async def list_people(actor: AdminDep, people: PeopleServiceDep, role: Role | None = None) -> list[Person]:
    """List the people, sorted by name or nick; `role` keeps only one role (admin only)."""
    return await people.people(role)


@people_router.patch(
    "/{person_id}",
    responses={status.HTTP_404_NOT_FOUND: {"description": "`data.code` = `person_not_found`"}} | _CONFLICT,
)
async def update_person(
    actor: AdminDep,
    person_id: PathId,
    body: PersonUpdate,
    people: PeopleServiceDep,
) -> Person:
    """Set or clear a person's name and/or make or unmake a teacher (admin only)."""
    return await people.update(actor, person_id, body)
