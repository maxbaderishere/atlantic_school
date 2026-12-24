"""Every error code a client may see in ``data.code``: one list for the API, the plugin and ``mc``.

The codes reach the front end through OpenAPI (``ErrorResult`` below is the body of every 4xx and
5xx answer), so a new code shows up in its generated types. Tests check that the lists match what
the code really sends: the plugin's ``ErrorCode.java``, the ``code`` of every ``AppError``,
``STUDENT_ERRORS`` of ``pylib/atlantic_school`` (``tests/test_error_codes.py``).

A new code goes into one of the three lists here, then wherever the tests point.
"""

from datetime import datetime
from typing import Literal, get_args

from pydantic import BaseModel

PluginErrorCode = Literal[
    "bad_request",
    "unauthorized",
    "unknown_action",
    "unknown_block",
    "unknown_entity",
    "unknown_item",
    "forbidden_item",
    "unknown_particle",
    "unknown_sound",
    "unknown_effect",
    "forbidden_effect",
    "world_not_found",
    "out_of_world",
    "player_not_found",
    "too_many_blocks",
    "out_of_workspace",
    "not_your_entity",
    "entity_gone",
    "no_path",
    "cannot_walk",
    "entity_frozen",
    "too_far",
    "target_blocked",
    "target_in_air",
    "plot_reset",
    "queue_full",
    "internal_error",
]
"""Codes of the McIde plugin (``protocol/ErrorCode.java``, in lower case); the API passes them on."""

ApiErrorCode = Literal[
    "username_taken",
    "nick_taken",
    "taken",
    "too_many_requests",
    "too_many_attempts",
    "project_error",
    "project_not_found",
    "name_taken",
    "too_many_projects",
    "too_much_progress",
    "project_changed",
    "wrong_format",
    "no_plot",
    "invalid_invite",
    "wrong_password",
    "forbidden",
    "person_not_found",
    "admin_role",
    "role_in_use",
    "wrong_role",
    "group_not_found",
    "group_name_taken",
    "group_has_lessons",
    "individual_group_full",
    "lesson_not_found",
    "lesson_closed",
    "lesson_not_started",
    "lesson_not_conducted",
    "schedule_conflict",
    "gallery_entry_not_found",
    "gallery_entry_changed",
    "entry_key_reused",
    "package_not_found",
    "payment_not_found",
    "payment_key_reused",
    "too_many_payments",
    "payment_not_paid",
    "payments_unavailable",
    "payment_provider_not_found",
    "bad_signature",
]
"""Codes of the API's own errors (``app/core/exceptions.py``)."""

ClientErrorCode = Literal[
    "not_a_number",
    "not_a_text",
    "invalid_argument",
    "signed_out",
    "unavailable",
    "entity_stuck",
    "forbidden_module",
]
"""Codes the ``mc`` module gives errors itself: argument checks before a request (``_checks.py``),
closed modules (``_imports.py``),
and what it derives from an answer without a code (``_client.py``)."""

ErrorCode = Literal[PluginErrorCode, ApiErrorCode, ClientErrorCode]
"""Any of them."""

ERROR_CODES: frozenset[str] = frozenset(get_args(ErrorCode))


class ValidationIssue(BaseModel):
    """One wrong field of a request (422).

    Attributes:
        loc: Where it is, such as ``["body", "args", "x"]``.
        msg: What is wrong with it.
    """

    loc: list[str | int]
    msg: str


class ConflictPerson(BaseModel):
    """A person named in a schedule conflict: only what the caller may already know.

    Attributes:
        id: The person's id.
        name: Real name, if an admin set it.
        mc_nick: Minecraft nick.
        username: Login.
    """

    id: int
    name: str | None
    mc_nick: str
    username: str


class ScheduleConflictItem(BaseModel):
    """One busy person and the time of the existing lesson that makes them busy.

    Never says whose lesson or which group it is.

    Attributes:
        who: Whether the busy person is the lesson's teacher or one of its students.
        person: The busy person.
        starts_at: Start of the existing lesson.
        ends_at: End of the existing lesson.
    """

    who: Literal["teacher", "student"]
    person: ConflictPerson
    starts_at: datetime
    ends_at: datetime


class ErrorData(BaseModel):
    """Details of an error, for the program rather than the person.

    Attributes:
        code: Why, when the error has a code.
        errors: The wrong fields of a 422 answer.
        conflicts: Who is busy and when (the existing lessons, at most 20), for ``schedule_conflict``.
        groups: Names of the groups that hold a role, for ``role_in_use``.
        lessons: How many planned lessons hold a role, for ``role_in_use``.
    """

    code: ErrorCode | None = None
    errors: list[ValidationIssue] | None = None
    conflicts: list[ScheduleConflictItem] | None = None
    groups: list[str] | None = None
    lessons: int | None = None


class ErrorResult(BaseModel):
    """The body of every error answer (``CommandResult`` with ``ok`` false), as OpenAPI shows it.

    Attributes:
        ok: Always false.
        error: What went wrong, in English.
        data: Its code or the wrong fields; null when there are none.
    """

    ok: Literal[False]
    error: str
    data: ErrorData | None = None


ERROR_RESPONSES: dict[int | str, dict[str, object]] = {
    "4XX": {"model": ErrorResult, "description": "The request cannot be carried out; `data.code` says why"},
    "5XX": {"model": ErrorResult, "description": "The server or the Minecraft server failed"},
}
"""For ``FastAPI(responses=...)``: every operation documents its error body."""
