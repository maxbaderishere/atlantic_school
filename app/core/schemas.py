"""Response body shared by every module: command results and errors."""

from datetime import UTC, date, datetime
from typing import Annotated

from fastapi import Path
from pydantic import AfterValidator, AwareDatetime, BaseModel, Field, StringConstraints

type ErrorResponses = dict[int | str, dict[str, str]]
"""HTTP status codes and error descriptions for FastAPI route documentation."""

MAX_ID = 2**31 - 1
"""The largest id a PostgreSQL INTEGER holds; a bigger one makes the driver fail."""

EntityId = Annotated[int, Field(ge=1, le=MAX_ID)]
"""An id of a row in a body or a query: 422 instead of a database error outside the range."""

PathId = Annotated[int, Path(ge=1, le=MAX_ID)]
"""An id of a row in a path."""

IdempotencyKey = Annotated[str, StringConstraints(min_length=8, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")]
"""The ``Idempotency-Key`` header: a request sent again with the same key is carried out once."""

EmailAddress = Annotated[
    str,
    StringConstraints(
        max_length=254, pattern=r"^[^@\s\x00-\x1f\x7f]+@[^@\s\x00-\x1f\x7f]+\.[^@\s\x00-\x1f\x7f]+$"
    ),
]
"""An address by its shape only: whether it exists shows when somebody writes to it."""

MIN_DATE = date(2000, 1, 1)
MAX_DATE = date(2100, 1, 1)
"""The calendar of the school: dates outside it are refused before any arithmetic on them."""


def _in_calendar(value: datetime) -> datetime:
    # the year first: comparing or converting a moment at the very edge of datetime may overflow
    if not MIN_DATE.year <= value.year < MAX_DATE.year + 1:
        raise ValueError("the time must be between 2000-01-01 and 2100-01-01")
    low = datetime(MIN_DATE.year, MIN_DATE.month, MIN_DATE.day, tzinfo=UTC)
    high = datetime(MAX_DATE.year, MAX_DATE.month, MAX_DATE.day, tzinfo=UTC)
    if not low <= value < high:
        raise ValueError("the time must be between 2000-01-01 and 2100-01-01")
    return value


def _date_in_calendar(value: date) -> date:
    if not MIN_DATE <= value <= MAX_DATE:
        raise ValueError("the date must be between 2000-01-01 and 2100-01-01")
    return value


CalendarDateTime = Annotated[AwareDatetime, AfterValidator(_in_calendar)]
"""A moment with a time zone, from 2000-01-01 to 2100-01-01 (exclusive)."""

CalendarDate = Annotated[date, AfterValidator(_date_in_calendar)]
"""A date from 2000-01-01 to 2100-01-01."""


class CommandResult(BaseModel):
    """Result of a command, also used as the body of error responses.

    Attributes:
        ok: Whether the command succeeded.
        data: Extra data, such as the server output or validation errors.
        error: Error message when ``ok`` is false.
    """

    ok: bool
    data: dict | None = None
    error: str | None = None
