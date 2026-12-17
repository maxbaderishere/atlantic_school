"""What the schedule and the Classroom plugin tell each other."""

from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, StringConstraints


class ClassroomTeacher(BaseModel):
    """Who runs the command in the game.

    Attributes:
        nick: Minecraft nick, as the game server knows it.
    """

    nick: Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9_]{1,16}$")]


class ClassroomSlot(BaseModel):
    """The lesson the game opens.

    Attributes:
        id: The lesson's id.
        ends_at: When the game closes it by itself.
        students: Minecraft nick of each active student -> their public id, the owner of their plot.
    """

    id: int
    ends_at: datetime
    students: dict[str, str]
