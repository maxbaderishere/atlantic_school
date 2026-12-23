"""Groups of the teacher's panel: a teacher reads his own, the admin makes and changes them."""

from fastapi import APIRouter, Response, status

from app.core.schemas import ErrorResponses, PathId
from app.modules.auth.dependencies import AdminDep, StaffDep
from app.modules.schedule.dependencies import GroupServiceDep
from app.modules.schedule.schemas import Group, GroupCreate, GroupUpdate

groups_router = APIRouter(tags=["groups"], prefix="/api/groups")

GroupId = PathId

_NOT_FOUND: ErrorResponses = {
    status.HTTP_404_NOT_FOUND: {
        "description": "`data.code` = `group_not_found`, or `person_not_found` for a teacher or student that does not exist",
    }
}
_CONFLICT: ErrorResponses = {
    status.HTTP_409_CONFLICT: {
        "description": "`data.code` = `group_name_taken`: the name is taken; `wrong_role`: the teacher is a student "
        "or a member is not a student; `individual_group_full`: an individual group would have more than one student",
    }
}


@groups_router.get("")
async def list_groups(actor: StaffDep, groups: GroupServiceDep) -> list[Group]:
    """List the groups: a teacher gets his own, an admin gets all of them."""
    return await groups.list_for(actor)


@groups_router.post("", status_code=status.HTTP_201_CREATED, responses=_NOT_FOUND | _CONFLICT)
async def create_group(actor: AdminDep, body: GroupCreate, groups: GroupServiceDep) -> Group:
    """Create a group with its teacher and students (admin only)."""
    return await groups.create(actor, body)


@groups_router.patch("/{group_id}", responses=_NOT_FOUND | _CONFLICT)
async def update_group(
    actor: AdminDep, group_id: GroupId, body: GroupUpdate, groups: GroupServiceDep
) -> Group:
    """Change a group's name, teacher, students or kind; `member_ids` replaces the list (admin only)."""
    return await groups.update(actor, group_id, body)


@groups_router.delete("/{group_id}", status_code=status.HTTP_204_NO_CONTENT, responses=_NOT_FOUND)
async def delete_group(actor: AdminDep, group_id: GroupId, groups: GroupServiceDep) -> Response:
    """Delete a group; its students stay (admin only)."""
    await groups.delete(actor, group_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
