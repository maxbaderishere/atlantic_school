"""Lessons of the teacher's panel: a teacher reaches his own, an admin all of them."""

from typing import Annotated

from fastapi import APIRouter, Query, Response, status

from app.core.schemas import ErrorResponses, PathId
from app.modules.auth.dependencies import AdminDep, StaffDep
from app.modules.schedule.dependencies import LessonServiceDep
from app.modules.schedule.lesson_schemas import (
    AttendanceBody,
    CancelBody,
    FeedbackBody,
    Lesson,
    LessonCreate,
    LessonQuery,
    LessonUpdate,
    Scope,
)

lessons_router = APIRouter(tags=["lessons"], prefix="/api/lessons")

LessonId = PathId

_NOT_FOUND: ErrorResponses = {
    status.HTTP_404_NOT_FOUND: {
        "description": "`data.code` = `lesson_not_found`: no such lesson, or it is another teacher's (the same answer)",
    }
}
_CONFLICT: ErrorResponses = {
    status.HTTP_409_CONFLICT: {
        "description": "`data.code` = `schedule_conflict` (`data.conflicts` say who is busy and when), `lesson_closed`, "
        "`lesson_not_started` or `lesson_not_conducted`",
    }
}


@lessons_router.get(
    "",
    responses={
        status.HTTP_404_NOT_FOUND: {
            "description": "`data.code` = `person_not_found`: a teacher asked for the lessons of another teacher",
        }
    },
)
async def list_lessons(
    actor: StaffDep, query: Annotated[LessonQuery, Query()], lessons: LessonServiceDep
) -> list[Lesson]:
    """List the lessons that overlap the range, by start: a teacher gets his own, an admin all (or one teacher's)."""
    return await lessons.calendar(actor, query)


@lessons_router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    responses={
        status.HTTP_404_NOT_FOUND: {"description": "`data.code` = `group_not_found` or `person_not_found`"}
    }
    | _CONFLICT,
)
async def create_lessons(actor: StaffDep, body: LessonCreate, lessons: LessonServiceDep) -> list[Lesson]:
    """Create a lesson, or a series with `repeat`; one conflict refuses the whole series."""
    return await lessons.create(actor, body)


@lessons_router.patch("/{lesson_id}", responses=_NOT_FOUND | _CONFLICT)
async def update_lesson(
    actor: StaffDep, lesson_id: LessonId, body: LessonUpdate, lessons: LessonServiceDep
) -> Lesson:
    """Move a planned lesson; an admin may also hand it to a substitute with `teacher_id`."""
    return await lessons.update(actor, lesson_id, body)


@lessons_router.post("/{lesson_id}/cancel", responses=_NOT_FOUND | _CONFLICT)
async def cancel_lesson(
    actor: StaffDep, lesson_id: LessonId, body: CancelBody, lessons: LessonServiceDep
) -> list[Lesson]:
    """Cancel a planned lesson, or it and the following planned lessons of its series (only your own)."""
    return await lessons.cancel(actor, lesson_id, body)


@lessons_router.post("/{lesson_id}/conduct", responses=_NOT_FOUND | _CONFLICT)
async def conduct_lesson(actor: StaffDep, lesson_id: LessonId, lessons: LessonServiceDep) -> Lesson:
    """Mark a planned lesson conducted once it has started; its participants are fixed from now on."""
    return await lessons.conduct(actor, lesson_id)


@lessons_router.put("/{lesson_id}/feedback", responses=_NOT_FOUND | _CONFLICT)
async def save_feedback(
    actor: StaffDep, lesson_id: LessonId, body: FeedbackBody, lessons: LessonServiceDep
) -> Lesson:
    """Save the feedback of a conducted lesson and of its students; it replaces what was saved."""
    return await lessons.save_feedback(actor, lesson_id, body)


@lessons_router.put("/{lesson_id}/attendance", responses=_NOT_FOUND | _CONFLICT)
async def mark_attendance(
    actor: StaffDep, lesson_id: LessonId, body: AttendanceBody, lessons: LessonServiceDep
) -> Lesson:
    """Say who missed a conducted lesson: they get it back on their balance; everyone else was there."""
    return await lessons.mark_attendance(actor, lesson_id, body)


@lessons_router.delete("/{lesson_id}", status_code=status.HTTP_204_NO_CONTENT, responses=_NOT_FOUND)
async def delete_lessons(
    actor: AdminDep,
    lesson_id: LessonId,
    lessons: LessonServiceDep,
    scope: Scope = "one",
) -> Response:
    """Delete a lesson, or it and the later lessons of its series that are not conducted (admin only)."""
    await lessons.delete(actor, lesson_id, scope)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
