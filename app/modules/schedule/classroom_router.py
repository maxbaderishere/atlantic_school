"""Schedule operations for the Classroom server."""

from hmac import compare_digest
from typing import Annotated

from fastapi import APIRouter, Depends, Header, Request, Response

from app.core.dependencies import DbDep
from app.core.exceptions import ForbiddenError
from app.core.schemas import PathId
from app.modules.schedule.classroom_schemas import ClassroomSlot, ClassroomTeacher
from app.modules.schedule.dependencies import LessonServiceDep
from app.modules.users.roles import STAFF_ROLES, Actor
from app.modules.users.service import UserService

classroom_router = APIRouter(prefix="/internal/classroom/lessons", include_in_schema=False)


async def classroom_actor(
    request: Request,
    body: ClassroomTeacher,
    db: DbDep,
    x_classroom_token: Annotated[str, Header()] = "",
) -> Actor:
    """Authenticate the plugin and resolve its connected player to an active staff account."""
    if not x_classroom_token or not compare_digest(
        x_classroom_token.encode(),
        request.app.state.classroom_token.encode(),
    ):
        raise ForbiddenError("Classroom authentication failed")
    user = await UserService(db).get_by_nick(body.nick)
    if user is None or not user.is_active or user.role not in STAFF_ROLES:
        raise ForbiddenError("An active school staff account is required")
    return Actor(user.id, user.role)


ClassroomActor = Annotated[Actor, Depends(classroom_actor)]


@classroom_router.post("/start")
async def start_classroom_lesson(actor: ClassroomActor, lessons: LessonServiceDep) -> ClassroomSlot:
    """Find the nearest eligible lesson assigned to this player."""
    return await lessons.classroom_slot(actor)


@classroom_router.post("/{lesson_id}/end", status_code=204)
async def end_classroom_lesson(
    actor: ClassroomActor, lessons: LessonServiceDep, lesson_id: PathId
) -> Response:
    """Record completion of this player's lesson."""
    await lessons.finish_classroom(actor, lesson_id)
    return Response(status_code=204)
