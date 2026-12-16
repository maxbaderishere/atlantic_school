"""Body of the people endpoint."""

from typing import Annotated, Literal, Self

from pydantic import BaseModel, ConfigDict, StringConstraints, model_validator

PersonName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64)]


class PersonUpdate(BaseModel):
    """What changes in a person; what is absent stays.

    The site makes and unmakes only teachers: ``admin`` is no value of ``role``.

    Attributes:
        name: The real name, 1-64 characters, trimmed; null clears it.
        role: ``student`` or ``teacher``.
    """

    model_config = ConfigDict(extra="forbid")

    name: PersonName | None = None
    role: Literal["student", "teacher"] | None = None

    @model_validator(mode="after")
    def _valid(self) -> Self:
        if not self.model_fields_set:
            raise ValueError("change at least one of name, role")
        if "role" in self.model_fields_set and self.role is None:
            raise ValueError("role cannot be null")
        return self
