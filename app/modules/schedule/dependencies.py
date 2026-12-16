"""FastAPI dependencies of the schedule module."""

from typing import Annotated

from fastapi import Depends

from app.core.dependencies import DbDep
from app.modules.schedule.lesson_service import LessonService
from app.modules.schedule.service import GroupService


def get_group_service(session: DbDep) -> GroupService:
    """Return the group service of the request's session."""
    return GroupService(session)


GroupServiceDep = Annotated[GroupService, Depends(get_group_service)]


def get_lesson_service(session: DbDep) -> LessonService:
    """Return the lesson service of the request's session."""
    return LessonService(session)


LessonServiceDep = Annotated[LessonService, Depends(get_lesson_service)]
