"""Bodies of the progress endpoints and their limits."""

from datetime import datetime
from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StringConstraints

from app.core.schemas import EntityId

MAX_STEPS = 100
"""The most steps one lesson keeps, done ones and hinted ones each."""

MAX_HINTS = 50
"""The most opened hints of one step."""

MAX_LESSONS_PER_REQUEST = 100

MAX_LESSONS = 300
"""The most lessons one user keeps."""

SlugId = Annotated[str, StringConstraints(max_length=64, pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$")]
"""The id of a lesson or of a step: lower-case words joined by dashes."""

HintCount = Annotated[int, Field(strict=True, ge=0, le=MAX_HINTS)]


class LessonProgress(BaseModel):
    """What a computer has of one lesson.

    Attributes:
        lesson_id: The lesson.
        done: Steps done.
        hints: Step id -> how many of its hints were opened.
        project_id: The project the lesson is written in; null when this computer knows none.
    """

    model_config = ConfigDict(extra="forbid")

    lesson_id: SlugId
    done: Annotated[list[SlugId], Field(max_length=MAX_STEPS)]
    hints: Annotated[dict[SlugId, HintCount], Field(max_length=MAX_STEPS)]
    project_id: EntityId | None


def _each_lesson_once(lessons: list[LessonProgress]) -> list[LessonProgress]:
    if len({lesson.lesson_id for lesson in lessons}) != len(lessons):
        raise ValueError("a lesson must not be sent twice")
    return lessons


ProgressBatch = Annotated[
    list[LessonProgress],
    Field(min_length=1, max_length=MAX_LESSONS_PER_REQUEST),
    AfterValidator(_each_lesson_once),
]
"""The lessons of one request."""


class LessonRecord(BaseModel):
    """The progress of one lesson as the server keeps it.

    Attributes:
        lesson_id: The lesson.
        done: Steps done.
        hints: Step id -> how many of its hints were opened.
        project_id: The project the lesson is written in; null when none is known.
        updated_at: When this record last changed.
    """

    model_config = ConfigDict(from_attributes=True)

    lesson_id: str
    done: list[str]
    hints: dict[str, int]
    project_id: int | None
    updated_at: datetime
