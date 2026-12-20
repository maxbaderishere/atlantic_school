"""Roles of the users: what a person may do in the school."""

from dataclasses import dataclass
from typing import Literal, get_args

Role = Literal["student", "teacher", "admin"]
"""``student`` is the default; ``teacher`` and ``admin`` are the staff. A guest has no account."""

ROLES: tuple[str, ...] = get_args(Role)


def parse_role(value: str) -> Role:
    """Return the role named by a text.

    Raises:
        ValueError: The text is no role.
    """
    match value:
        case "student" | "teacher" | "admin":
            return value
        case _:
            raise ValueError(f"unknown role '{value}' (one of {', '.join(ROLES)})")


STAFF_ROLES: frozenset[str] = frozenset({"teacher", "admin"})
"""Roles that may use the teacher's panel."""


@dataclass(frozen=True, slots=True)
class Actor:
    """The signed-in user as the database knows them right now.

    Attributes:
        id: The user's id.
        role: The user's role, read from the database on this request.
    """

    id: int
    role: Role
