"""Laying out a series of lessons from a repeat rule."""

from collections.abc import Collection
from datetime import UTC, date, datetime, timedelta
from zoneinfo import ZoneInfo

MAX_SERIES_LESSONS = 200
"""Most lessons one request may make."""


def expand_series(
    starts_at: datetime,
    ends_at: datetime,
    weekdays: Collection[int],
    until: date,
    zone: ZoneInfo,
) -> list[tuple[datetime, datetime]]:
    """Return the start and end (UTC) of every lesson of a series.

    The first lesson is the one given, on its local date in ``zone`` whatever its weekday. The others
    are on every later local date up to ``until`` (inclusive) whose weekday is in ``weekdays``. They
    keep the first lesson's wall-clock start in ``zone`` across changes of the clocks and its length.

    Args:
        starts_at: Start of the first lesson, aware.
        ends_at: End of the first lesson, aware.
        weekdays: Days of the week of the other lessons, 0 = Monday ... 6 = Sunday.
        until: The last local date a lesson may be on.
        zone: The time zone whose wall clock the series keeps.

    Returns:
        The lessons in time order, the first one as given.

    Raises:
        ValueError: ``until`` is before the first lesson's date, or there are more than 200 lessons.
    """
    local = starts_at.astimezone(zone)
    first_day = local.date()
    if until < first_day:
        raise ValueError("the series ends before its first lesson")
    length = ends_at - starts_at
    lessons = [(starts_at.astimezone(UTC), ends_at.astimezone(UTC))]
    day = first_day
    while True:
        day += timedelta(days=1)
        if day > until:
            return lessons
        if day.weekday() not in weekdays:
            continue
        if len(lessons) == MAX_SERIES_LESSONS:
            raise ValueError(f"a series has at most {MAX_SERIES_LESSONS} lessons")
        start = datetime.combine(day, local.time(), tzinfo=zone).astimezone(UTC)
        lessons.append((start, start + length))
