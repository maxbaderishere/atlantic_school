"""The lessons of the signed-in user as a student: the schedule of the personal account."""

from typing import Annotated

from fastapi import APIRouter, Query

from app.modules.auth.dependencies import ActorDep
from app.modules.schedule.dependencies import LessonServiceDep
from app.modules.schedule.lesson_schemas import LessonRange, MyLesson

my_lessons_router = APIRouter(tags=["lessons"], prefix="/api/my")


@my_lessons_router.get("/lessons")
async def my_lessons(
    actor: ActorDep, within: Annotated[LessonRange, Query()], lessons: LessonServiceDep
) -> list[MyLesson]:
    """List the user's own lessons as a student that overlap the range, by start; cancelled ones too.

    Any role may ask; a teacher who is in no group gets an empty list.
    """
    return await lessons.of_student(actor.id, within)
