"""Values that functions of the module return.

TODO:
    Pos: x, y, z (and yaw, pitch for players); a NamedTuple, so ``x, y, z = pos`` works.
"""

__all__ = ["Pos"]

from typing import NamedTuple

PosUnpacked = tuple[float, float, float, float ,float]

class Pos(NamedTuple):
    x: float
    y: float
    z: float
    yaw: float = 0.0
    pitch: float = 0.0

    def unpack(self) -> PosUnpacked:
        return (self.x, self.y, self.z, self.yaw, self.pitch)
        