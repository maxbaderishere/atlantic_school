"""Errors the student's program can get from ``mc``, and can catch by name.

Every one is a ``MinecraftError``, so ``except mc.errors.MinecraftError`` catches all of them::

    try:
        mc.world.place(x, 400, z, "stone")
    except mc.errors.OutOfWorldError:
        mc.player.message("Too high!")

They are what the student sees. How the module learns about an error from the API and the plugin
is internal (``atlantic_school._errors.MCError``, by code) and is turned into one of these at the boundary.
"""

__all__ = [
    "EntityGoneError",
    "ForbiddenEffectError",
    "ForbiddenItemError",
    "ForbiddenModuleError",
    "MinecraftError",
    "NoPathError",
    "NotFoundError",
    "NotYourEntityError",
    "OutOfWorldError",
    "ServerBusyError",
    "ServerUnavailableError",
    "SignedOutError",
    "UnknownBlockError",
    "UnknownEffectError",
    "UnknownEntityError",
    "UnknownItemError",
    "UnknownParticleError",
    "UnknownSoundError",
    "WrongTypeError",
    "WrongValueError",
]


class MinecraftError(Exception):
    """Something ``mc`` could not do. The parent of every error below.

    Attributes:
        code: What exactly went wrong, such as ``"out_of_world"`` or ``"not_a_number"``;
            the IDE explains an error by it. None when the server did not say.
        field: The argument the error is about, such as ``"x"`` or ``"block"``; None when
            it is not about one argument.
    """

    def __init__(self, message: str, code: str | None = None, field: str | None = None) -> None:
        super().__init__(message)
        self.code = code
        self.field = field


class WrongTypeError(MinecraftError, TypeError):
    """An argument is of the wrong type: text instead of a number, a number instead of text.

    Codes: ``"not_a_number"``, ``"not_a_text"``.
    """


class WrongValueError(MinecraftError, ValueError):
    """An argument has the right type, but the value does not fit: a box too big, a bad mode.

    Codes: ``"invalid_argument"``, ``"too_many_blocks"``.
    """


class UnknownBlockError(WrongValueError):
    """There is no block with this id, such as ``"stome"``. Code: ``"unknown_block"``."""


class UnknownEntityError(WrongValueError):
    """There is no entity with this id, such as ``"pigg"``. Code: ``"unknown_entity"``."""


class UnknownItemError(WrongValueError):
    """There is no item with this id, such as ``"diamnod"``, or it is a block you cannot hold,
    such as ``"water"``. Code: ``"unknown_item"``.
    """


class UnknownParticleError(WrongValueError):
    """There is no particle with this id, such as ``"hart"``, or it needs a colour or a block,
    such as ``"dust"``. Code: ``"unknown_particle"``.
    """


class UnknownSoundError(WrongValueError):
    """There is no sound with this id, such as ``"cat"`` instead of ``"entity.cat.ambient"``.
    Code: ``"unknown_sound"``.
    """


class UnknownEffectError(WrongValueError):
    """There is no potion effect with this id, such as ``"sped"``. Code: ``"unknown_effect"``."""


class ForbiddenEffectError(WrongValueError):
    """Code may not put this effect on you: the omens, which start raids and trials.
    Code: ``"forbidden_effect"``.
    """


class ForbiddenItemError(WrongValueError):
    """Code may not hand out this item: command blocks, portals, spawn eggs and the like.
    Code: ``"forbidden_item"``.
    """


class ForbiddenModuleError(MinecraftError, ImportError):
    """The IDE does not open this module, such as ``os`` or ``js``. Code: ``"forbidden_module"``."""


class OutOfWorldError(MinecraftError):
    """The coordinates are outside where code may build: above or below the world, or off the
    student's own area. Codes: ``"out_of_world"``, ``"out_of_workspace"``.
    """


class NotFoundError(MinecraftError):
    """The world, the player or your plot is not there: a world name with a typo, the player is
    offline, or you have no plot yet.

    Codes: ``"world_not_found"``, ``"player_not_found"``, ``"no_plot"``.
    """


class EntityGoneError(NotFoundError):
    """The entity is gone: it died, was removed, or is too far from the players to be loaded.
    Code: ``"entity_gone"``.
    """


class NotYourEntityError(MinecraftError):
    """The entity is not yours: code can only control the entities it spawned itself.
    Code: ``"not_your_entity"``.
    """


class NoPathError(MinecraftError):
    """The entity cannot go there; ``code`` says why, and what to change.

    ``"too_far"``: walk in shorter steps; ``"target_blocked"``: a block stands there, aim above it;
    ``"target_in_air"``: nothing to stand on, aim right above the ground; ``"no_path"``: walls, water
    or a drop are in the way; ``"cannot_walk"``: this entity does not walk; ``"entity_frozen"``:
    unfreeze it; ``"entity_stuck"``: something blocked it on the way.
    """


class ServerBusyError(MinecraftError):
    """Too many commands at once, even after waiting: add ``mc.wait()`` to the loop.

    Code: ``"queue_full"``.
    """


class SignedOutError(MinecraftError):
    """The IDE is not signed in any more: sign in again and run once more. Code: ``"signed_out"``."""


class ServerUnavailableError(MinecraftError):
    """The Minecraft server cannot be reached or did not answer. Code: ``"unavailable"``."""
