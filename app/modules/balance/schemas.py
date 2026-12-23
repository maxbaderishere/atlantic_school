"""Bodies of the balance endpoints."""

from datetime import datetime
from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StringConstraints

from app.modules.balance.models import LedgerKind, LessonKind

MAX_ADJUSTMENT = 200
"""The most lessons one hand entry may add or take."""

HISTORY_PAGE = 50
"""How many rows of the history are returned when the caller does not say."""

MAX_HISTORY_PAGE = 100


def _not_zero(value: int) -> int:
    if value == 0:
        raise ValueError("the amount must not be zero")
    return value


Amount = Annotated[int, Field(strict=True, ge=-MAX_ADJUSTMENT, le=MAX_ADJUSTMENT), AfterValidator(_not_zero)]
COMMENT_PATTERN = r"^[^\x00-\x1f\x7f-\x9f]*$"
"""One line of text: no control characters, so no tabs or line breaks either."""

Comment = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200, pattern=COMMENT_PATTERN)
]


class KindBalance(BaseModel):
    """The balance of one lesson kind.

    Attributes:
        left: Lessons left; negative is a debt.
        low: There are entries and few lessons are left, or none.
        used: There is at least one entry of this kind.
    """

    left: int
    low: bool
    used: bool


class Balance(BaseModel):
    """Both balances of a student.

    Attributes:
        tracked: There is at least one entry; without one, lessons are not counted.
        group: Group lessons.
        individual: Individual lessons.
    """

    tracked: bool
    group: KindBalance
    individual: KindBalance


class LedgerEntry(BaseModel):
    """One row of the history; who made it is not shown.

    Attributes:
        id: Pass the last one as ``before`` to get older rows.
        lesson_kind: Which of the two balances.
        amount: Lessons added (positive) or taken (negative).
        kind: Why the row exists.
        lesson_starts_at: When the lesson charged or given back started; null for other rows.
        comment: Why, in words; may be empty.
        created_at: When the row was added.
    """

    model_config = ConfigDict(from_attributes=True)

    id: int
    lesson_kind: LessonKind
    amount: int
    kind: LedgerKind
    lesson_starts_at: datetime | None
    comment: str
    created_at: datetime


class BalanceAdjustment(BaseModel):
    """Lessons the admin adds or takes by hand.

    Attributes:
        lesson_kind: Which of the two balances.
        amount: From -200 to 200, not zero.
        comment: Why, one line of 1-200 characters, trimmed.
    """

    model_config = ConfigDict(extra="forbid")

    lesson_kind: LessonKind
    amount: Amount
    comment: Comment
