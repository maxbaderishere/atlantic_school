"""Entities of the world: spawn one, then control it; a student controls only the entities their code spawned.

Thin wrappers over ``execute("world", <name>, args)``; names do not shadow builtins.
Coordinates are rounded down to whole blocks; an argument of the wrong type raises
``mc.errors.WrongTypeError`` with code ``"not_a_number"`` or ``"not_a_text"`` and the argument in ``field``.
"""

from dataclasses import dataclass

from atlantic_school._checks import flag, text, whole
from atlantic_school._client import execute
from atlantic_school.errors import EntityGoneError, NoPathError
from atlantic_school.models import Model, Pos, PosUnpacked
from atlantic_school.utils import wait as _wait

__all__: list[str] = ["Entity", "entities_near", "spawn_entity"]

_POLL_SECONDS = 0.5


def _still_walking(entity: "Entity") -> bool:
    """Tell whether a walk the entity was sent on goes on, and fail if it ended short of the target.

    Args:
        entity: The entity that walks.

    Returns:
        True while the entity walks, False once it arrived or has no target.

    Raises:
        NoPathError: It stopped on the way: something blocked it (code ``"entity_stuck"``) or it was
            frozen (code ``"entity_frozen"``).
    """
    # "idle", "walking", "arrived", "stuck" or "frozen"; the last three are reported once
    movement = execute("world", "entity_status", {"uuid": entity.uuid})["movement"]
    if movement == "stuck":
        raise NoPathError(
            "The entity got stuck on the way: something blocks it", code="entity_stuck", field=None
        )
    if movement == "frozen":
        raise NoPathError("The entity was frozen on the way", code="entity_frozen", field=None)
    return movement == "walking"


# eq=False keeps str's == and hash, so an Entity still equals its UUID and works as a dict key
@dataclass(frozen=True, eq=False)
class Entity(str, Model):
    """A mob in the world: as a string it is the mob's UUID, so it can be printed or compared.

    Attributes:
        uuid: The UUID of the mob, the same text as the entity itself; cannot be changed.
    """

    uuid: str

    def position(self) -> PosUnpacked:
        """Return where this entity is and the direction it looks.

        Returns:
            A tuple ``(x, y, z, yaw, pitch)``, so it can be unpacked:
            ``x, y, z, yaw, pitch = pig.position()``.
        """
        data = execute("world", "entity_position", {"uuid": self.uuid})
        return Pos(data["x"], data["y"], data["z"], data["yaw"], data["pitch"]).unpack()

    def teleport(self, x: float, y: float, z: float) -> None:
        """Teleport this entity to (x, y, z); it keeps looking the same way.

        Args:
            x: X coordinate; rounded down to a whole block.
            y: Y coordinate; rounded down to a whole block.
            z: Z coordinate; rounded down to a whole block.
        """
        args: dict[str, int | str] = {
            "uuid": self.uuid,
            "x": whole(x, "x"),
            "y": whole(y, "y"),
            "z": whole(z, "z"),
        }
        execute("world", "entity_teleport", args)

    def set_name(self, name: str | None) -> None:
        """Give this entity a name that is always shown above it; ``None`` removes the name.

        Args:
            name: The new name, plain text; ``None`` for no name.
        """
        args: dict[str, str | None] = {
            "uuid": self.uuid,
            "name": None if name is None else text(name, "name"),
        }
        execute("world", "entity_set_name", args)

    def glow(self, on: bool = True) -> None:
        """Make this entity glow so it is easy to see; ``glow(False)`` turns it off.

        Args:
            on: ``True`` to glow, ``False`` to stop glowing.
        """
        execute("world", "entity_glow", {"uuid": self.uuid, "on": flag(on, "on")})

    def freeze(self, on: bool = True) -> None:
        """Make this entity stand still; ``freeze(False)`` lets it move again.

        Args:
            on: ``True`` to freeze, ``False`` to unfreeze.
        """
        execute("world", "entity_freeze", {"uuid": self.uuid, "on": flag(on, "on")})

    def move_to(self, x: float, y: float, z: float, wait: bool = False) -> None:
        """Send this entity walking to (x, y, z); with ``wait=True`` the program waits until it gets there.

        Without ``wait`` the entity sets off and the program goes on at once. With ``wait=True`` the
        program waits until the entity arrives.

        Args:
            x: X coordinate; rounded down to a whole block.
            y: Y coordinate; rounded down to a whole block.
            z: Z coordinate; rounded down to a whole block.
            wait: ``True`` to wait until the entity has arrived.

        Raises:
            NoPathError: The entity cannot go there; ``code`` says why: ``"too_far"`` (walk in shorter
                steps), ``"target_blocked"`` (a block at the place), ``"target_in_air"`` (nothing to
                stand on), ``"no_path"`` (no way), ``"cannot_walk"``, ``"entity_frozen"``,
                ``"entity_stuck"`` (blocked on the way).
        """
        args: dict[str, int | str] = {
            "uuid": self.uuid,
            "x": whole(x, "x"),
            "y": whole(y, "y"),
            "z": whole(z, "z"),
        }
        wait_until_there = flag(wait, "wait")
        execute("world", "entity_move_to", args)
        while wait_until_there:
            _wait(_POLL_SECONDS)
            if not _still_walking(self):
                return

    def remove(self) -> None:
        """Remove this entity from the world.

        Raises:
            EntityGoneError: The entity is already gone.
        """
        execute("world", "entity_remove", {"uuid": self.uuid})

    def is_alive(self) -> bool:
        """Tell whether this entity is still there.

        Returns:
            ``False`` if the entity died, was removed or is far away (its chunk is not loaded),
            ``True`` otherwise.
        """
        # Ask for the position, not the movement status: the status reports "arrived" or "stuck"
        # only once, and another script waiting for this entity to walk somewhere needs it.
        try:
            execute("world", "entity_position", {"uuid": self.uuid})
        except EntityGoneError:
            return False
        return True


def spawn_entity(
    x: float, y: float, z: float, entity: str, name: str | None = None, world: str | None = None
) -> Entity:
    """Spawn an entity at (x, y, z) and return it.

    Args:
        x: X coordinate; rounded down to a whole block.
        y: Y coordinate; rounded down to a whole block.
        z: Z coordinate; rounded down to a whole block.
        entity: Entity type, e.g. ``"pig"`` or ``"minecraft:zombie"``.
        name: Custom name shown above the entity; none when omitted.
        world: Name of the world; the default world when omitted.

    Returns:
        The spawned mob: a string with its UUID, also in ``.uuid``, to find this mob again later.
    """
    args: dict[str, int | str] = {
        "x": whole(x, "x"),
        "y": whole(y, "y"),
        "z": whole(z, "z"),
        "entity": text(entity, "entity"),
    }
    if name is not None:
        args["name"] = name
    if world is not None:
        args["world"] = world
    return Entity(execute("world", "spawn_entity", args)["uuid"])


def entities_near(x: float, y: float, z: float, radius: float = 16, world: str | None = None) -> list[Entity]:
    """Find your own entities within ``radius`` blocks of (x, y, z), nearest first.

    Only the entities your code spawned are found.

    Args:
        x: X coordinate of the centre; rounded down to a whole block.
        y: Y coordinate of the centre; rounded down to a whole block.
        z: Z coordinate of the centre; rounded down to a whole block.
        radius: How far to look, in blocks; rounded down to a whole number, from 1 up to the server limit.
        world: Name of the world; the default world when omitted.

    Returns:
        A list of entities, the nearest first; empty if there are none.
    """
    args: dict[str, int | str] = {
        "x": whole(x, "x"),
        "y": whole(y, "y"),
        "z": whole(z, "z"),
        "radius": whole(radius, "radius"),
    }
    if world is not None:
        args["world"] = world
    return [Entity(item["uuid"]) for item in execute("world", "entity_nearby", args)["entities"]]
