"""How a person is shown to other people."""

from typing import Annotated

from pydantic import BaseModel, ConfigDict, StringConstraints

from app.modules.users.roles import Role

PersonName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64)]


class PersonRef(BaseModel):
    """A person as groups and lessons name them: no role, no secrets.

    Attributes:
        id: The user's id.
        name: Real name, from an admin or the person; the UI shows the nick while it is null.
        mc_nick: Minecraft nick.
        username: Login.
    """

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str | None
    mc_nick: str
    username: str


class Person(PersonRef):
    """A person as the admin sees them in the people list.

    Attributes:
        role: ``student``, ``teacher`` or ``admin``.
        is_active: A disabled user cannot sign in.
        balance_tracked: There are entries about their lessons, so lessons are counted.
    """

    role: Role
    is_active: bool
    balance_tracked: bool
