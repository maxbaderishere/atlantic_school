"""Bodies, query and answers of the lesson endpoints."""

from datetime import UTC, datetime, timedelta
from typing import Annotated, Literal, Self
from uuid import UUID
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.core.schemas import CalendarDate, CalendarDateTime, EntityId
from app.modules.schedule.models import LessonStatus
from app.modules.schedule.series import expand_series
from app.modules.users.schemas import PersonRef

MAX_LESSON_LENGTH = timedelta(hours=8)
"""The longest lesson."""

MAX_RANGE = timedelta(days=100)
"""The widest range of the calendar one request may ask for."""

MAX_FEEDBACK_LENGTH = 4000
"""The longest feedback text."""

Feedback = Annotated[str, Field(max_length=MAX_FEEDBACK_LENGTH)]
Scope = Literal["one", "following"]
"""One lesson, or this one and the following ones of its series."""


def zone_of(name: str) -> ZoneInfo:
    """Return the IANA zone with this name.

    Raises:
        ValueError: There is no such zone.
    """
    try:
        return ZoneInfo(name)
    except (ZoneInfoNotFoundError, ValueError, OSError) as err:
        raise ValueError(f"unknown time zone '{name}'") from err


def _check_times(starts_at: datetime, ends_at: datetime) -> None:
    if ends_at <= starts_at:
        raise ValueError("ends_at must be after starts_at")
    if ends_at - starts_at > MAX_LESSON_LENGTH:
        raise ValueError("a lesson lasts at most 8 hours")


class Repeat(BaseModel):
    """How a lesson repeats.

    Attributes:
        weekdays: Days of the week, 0 = Monday ... 6 = Sunday.
        until: The last local date of a lesson, inclusive.
        timezone: IANA zone whose wall clock the lessons keep across changes of the clocks.
    """

    model_config = ConfigDict(extra="forbid")

    weekdays: Annotated[list[Annotated[int, Field(ge=0, le=6)]], Field(min_length=1, max_length=7)]
    until: CalendarDate
    timezone: Annotated[str, Field(min_length=1, max_length=64)]

    @field_validator("timezone")
    @classmethod
    def _known_zone(cls, value: str) -> str:
        zone_of(value)
        return value


class LessonCreate(BaseModel):
    """A new lesson, or a series of them.

    Attributes:
        group_id: The group.
        starts_at: Start, with a time zone.
        ends_at: End, with a time zone; at most 8 hours after the start.
        teacher_id: The teacher; by default the group's. Only an admin names another.
        repeat: Makes a series: the lesson as given, then one on each listed weekday up to ``until``.
    """

    model_config = ConfigDict(extra="forbid")

    group_id: EntityId
    starts_at: CalendarDateTime
    ends_at: CalendarDateTime
    teacher_id: EntityId | None = None
    repeat: Repeat | None = None

    @model_validator(mode="after")
    def _valid(self) -> Self:
        _check_times(self.starts_at, self.ends_at)
        if self.repeat is not None:
            self.windows()
        return self

    def windows(self) -> list[tuple[datetime, datetime]]:
        """Return the start and end (UTC) of every lesson to make, in time order."""
        if self.repeat is None:
            return [(self.starts_at.astimezone(UTC), self.ends_at.astimezone(UTC))]
        return expand_series(
            self.starts_at,
            self.ends_at,
            self.repeat.weekdays,
            self.repeat.until,
            zone_of(self.repeat.timezone),
        )


class LessonUpdate(BaseModel):
    """What changes in a planned lesson: its time (both ends) and/or its teacher.

    Attributes:
        starts_at: New start.
        ends_at: New end.
        teacher_id: The substitute (admin only).
    """

    model_config = ConfigDict(extra="forbid")

    starts_at: CalendarDateTime | None = None
    ends_at: CalendarDateTime | None = None
    teacher_id: EntityId | None = None

    @model_validator(mode="after")
    def _valid(self) -> Self:
        if not self.model_fields_set:
            raise ValueError("change at least one of starts_at and ends_at, teacher_id")
        if any(getattr(self, field) is None for field in self.model_fields_set):
            raise ValueError("a field that is present cannot be null")
        if (self.starts_at is None) != (self.ends_at is None):
            raise ValueError("starts_at and ends_at change together")
        if self.starts_at is not None and self.ends_at is not None:
            _check_times(self.starts_at, self.ends_at)
        return self


class LessonRange(BaseModel):
    """The calendar range of a lesson list.

    Attributes:
        from_: Start of the range.
        to: End of the range; at most 100 days after its start.
    """

    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    from_: CalendarDateTime = Field(alias="from")
    to: CalendarDateTime

    @model_validator(mode="after")
    def _valid(self) -> Self:
        if self.to <= self.from_:
            raise ValueError("to must be after from")
        if self.to - self.from_ > MAX_RANGE:
            raise ValueError("the range is at most 100 days")
        return self


class LessonQuery(LessonRange):
    """What the panel asks the lesson list for.

    Attributes:
        teacher_id: Only this teacher's lessons (an admin may ask for any; a teacher only for himself).
    """

    teacher_id: EntityId | None = None


class CancelBody(BaseModel):
    """How much to cancel.

    Attributes:
        scope: This lesson, or this and the following ones of its series.
    """

    model_config = ConfigDict(extra="forbid")

    scope: Scope


class ParticipantFeedback(BaseModel):
    """The teacher's text about one student of a lesson.

    Attributes:
        student_id: The student, a participant of the lesson.
        feedback: The text, may be empty.
    """

    model_config = ConfigDict(extra="forbid")

    student_id: EntityId
    feedback: Feedback


class FeedbackBody(BaseModel):
    """All feedback of a lesson; it replaces what was saved before.

    Attributes:
        feedback: The text about the lesson, may be empty.
        participants: Texts about students; a student not listed gets an empty text.
    """

    model_config = ConfigDict(extra="forbid")

    feedback: Feedback
    participants: Annotated[list[ParticipantFeedback], Field(max_length=200)]

    @model_validator(mode="after")
    def _once_each(self) -> Self:
        ids = [p.student_id for p in self.participants]
        if len(ids) != len(set(ids)):
            raise ValueError("a student is listed twice")
        return self


class AttendanceBody(BaseModel):
    """Who missed a lesson; it replaces what was marked before.

    Attributes:
        absent_ids: The participants who did not come; everyone else was there.
    """

    model_config = ConfigDict(extra="forbid")

    absent_ids: Annotated[list[EntityId], Field(max_length=200)]


class GroupRef(BaseModel):
    """The group of a lesson.

    Attributes:
        id: The group's id.
        name: Its name.
    """

    id: int
    name: str


class Participant(PersonRef):
    """A student of a lesson.

    Attributes:
        feedback: The teacher's text about the student; empty until the lesson is conducted.
        attended: False once the student is marked absent from a conducted lesson.
        out_of_lessons: The student's lessons are counted and none of the group's kind are left.
    """

    feedback: str
    attended: bool
    out_of_lessons: bool


class Lesson(BaseModel):
    """A lesson as the panel shows it.

    Attributes:
        id: The lesson's id.
        group: Its group.
        teacher: Who teaches it.
        participants: The group's current members while the lesson is planned and has not ended; the
            students the group had when it was conducted, cancelled or over afterwards.
        starts_at: Start, UTC.
        ends_at: End, UTC.
        series_id: Shared by the lessons of one series; null for a single lesson.
        status: ``planned``, ``conducted`` or ``cancelled``.
        feedback: The teacher's text about the lesson.
        feedback_shared: The students read the feedback of this lesson and about themselves; false until
            it is saved on a conducted lesson.
    """

    id: int
    group: GroupRef
    teacher: PersonRef
    participants: list[Participant]
    starts_at: datetime
    ends_at: datetime
    series_id: UUID | None
    status: LessonStatus
    feedback: str
    feedback_shared: bool


class MyTeacher(BaseModel):
    """The teacher of a lesson as a student sees them: no login, no id.

    Attributes:
        name: Real name, set by an admin; the UI shows the nick while it is null.
        mc_nick: Minecraft nick.
    """

    model_config = ConfigDict(from_attributes=True)

    name: str | None
    mc_nick: str


class MyLesson(BaseModel):
    """A lesson as its student sees it.

    Without classmates and without the texts about them.

    Attributes:
        id: The lesson's id.
        group: Name of the group.
        teacher: Who teaches it.
        starts_at: Start, UTC.
        ends_at: End, UTC.
        status: ``planned``, ``conducted`` or ``cancelled``.
        feedback: The teacher's text about the lesson; empty if there is none or it is not open to students.
        my_feedback: The teacher's text about this student; empty in the same cases.
    """

    id: int
    group: str
    teacher: MyTeacher
    starts_at: datetime
    ends_at: datetime
    status: LessonStatus
    feedback: str
    my_feedback: str
