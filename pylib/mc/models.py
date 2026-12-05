"""Values that functions of the module return."""

from dataclasses import dataclass

__all__ = ["Entity", "Model", "Pos"]

PosUnpacked = tuple[float, float, float, float, float]


class Model:
    """Base of every value the ``mc`` module returns: ``isinstance(value, mc.Model)``."""

    __slots__ = ()


@dataclass(frozen=True)
class Pos(Model):
    """A point in the world and the direction a player looks there.

    Attributes:
        x: X coordinate.
        y: Y coordinate (height).
        z: Z coordinate.
        yaw: Turn left or right, in degrees.
        pitch: Tilt up or down, in degrees.
    """

    x: float
    y: float
    z: float
    yaw: float = 0.0
    pitch: float = 0.0

    def unpack(self) -> PosUnpacked:
        """Return ``(x, y, z, yaw, pitch)``, to unpack into variables."""
        return (self.x, self.y, self.z, self.yaw, self.pitch)


# eq=False keeps str's == and hash, so an Entity still equals its UUID and works as a dict key
@dataclass(frozen=True, eq=False)
class Entity(str, Model):
    """A mob in the world: as a string it is the mob's UUID, so it can be printed or compared.

    Attributes:
        uuid: The UUID of the mob, the same text as the entity itself; cannot be changed.
    """

    uuid: str
