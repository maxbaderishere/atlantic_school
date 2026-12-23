"""Bodies and answers of the group endpoints."""

from typing import Annotated, Self

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

from app.core.schemas import EntityId
from app.modules.balance.models import LessonKind
from app.modules.users.schemas import PersonRef

GroupName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64)]

MAX_GROUP_MEMBERS = 200
"""Most students one group may hold in a single request."""


class GroupCreate(BaseModel):
    """A new group.

    Attributes:
        name: Unique name, 1-64 characters, trimmed.
        teacher_id: A teacher or an admin.
        member_ids: Students of the group.
        kind: ``group`` (the default) or ``individual``, which holds at most one student.
    """

    model_config = ConfigDict(extra="forbid")

    name: GroupName
    teacher_id: EntityId
    member_ids: Annotated[list[EntityId], Field(max_length=MAX_GROUP_MEMBERS)]
    # A factory keeps the default out of the schema: the front end's types would require the field
    kind: LessonKind = Field(default_factory=lambda: "group")


class GroupUpdate(BaseModel):
    """What changes in a group; what is absent stays.

    Attributes:
        name: New name.
        teacher_id: New teacher.
        member_ids: The whole new list of students.
        kind: ``group`` or ``individual``; lessons that are over stay of the old kind.
    """

    model_config = ConfigDict(extra="forbid")

    name: GroupName | None = None
    teacher_id: EntityId | None = None
    member_ids: Annotated[list[EntityId], Field(max_length=MAX_GROUP_MEMBERS)] | None = None
    kind: LessonKind | None = None

    @model_validator(mode="after")
    def _not_empty(self) -> Self:
        if not self.model_fields_set:
            raise ValueError("change at least one of name, teacher_id, member_ids, kind")
        if any(getattr(self, field) is None for field in self.model_fields_set):
            raise ValueError("a field that is present cannot be null")
        return self


class Group(BaseModel):
    """A group as the panel shows it.

    Attributes:
        id: The group's id.
        name: Its name.
        teacher: Its teacher.
        members: Its students, sorted by name or nick.
        kind: Which balance its lessons are charged to.
    """

    id: int
    name: str
    teacher: PersonRef
    members: list[PersonRef]
    kind: LessonKind
