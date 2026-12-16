"""Functions of the ``world`` group: blocks, entities, items, particles and sounds.

The group is split by area: ``blocks`` (place, place_many, fill, get_block), ``entities`` (spawn_entity,
Entity) and ``effects`` (dropped items, particles, sounds). Every name of theirs is also here,
so ``mc.world.place`` and ``mc.world.blocks.place`` are the same function.
"""

from atlantic_school.world import blocks, effects, entities
from atlantic_school.world.blocks import *
from atlantic_school.world.effects import *
from atlantic_school.world.entities import *

# Built from the modules' lists, so a new function needs adding in one place only
__all__: list[str] = []
__all__ += blocks.__all__
__all__ += entities.__all__
__all__ += effects.__all__

__service_params__ = ["world"]
"""Arguments the student never passes: the IDE's hints and documentation leave them out."""
