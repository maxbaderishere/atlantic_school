"""Progress of lessons: everyone signed in reads and adds to their own; no route takes another's id."""

from typing import Annotated

from fastapi import APIRouter, Body, status

from app.modules.auth.dependencies import ActorDep
from app.modules.progress.dependencies import ProgressServiceDep
from app.modules.progress.schemas import LessonRecord, ProgressBatch

my_progress_router = APIRouter(tags=["progress"], prefix="/api/my/progress")


@my_progress_router.get("")
async def my_progress(actor: ActorDep, progress: ProgressServiceDep) -> list[LessonRecord]:
    """Return the user's own progress of every lesson, sorted by lesson id."""
    return await progress.all(actor.id)


@my_progress_router.post(
    "",
    responses={status.HTTP_409_CONFLICT: {"description": "`data.code` = `too_much_progress`"}},
)
async def add_my_progress(
    actor: ActorDep, lessons: Annotated[ProgressBatch, Body()], progress: ProgressServiceDep
) -> list[LessonRecord]:
    """Merge what a computer has into the user's progress and return all of it.

    Nothing done is taken away, so sending the same again, or an old copy, is safe.
    """
    return await progress.merge(actor.id, lessons)
