"""Commands of the ``player`` group: the caller's own player, named by the access token."""

from typing import Literal

from app.modules.execution.schemas.args.player import (
    AddXpArgs,
    ClearEffectsArgs,
    ClearInventoryArgs,
    EffectArgs,
    GetInventoryArgs,
    GetXpArgs,
    GiveArgs,
    MessageArgs,
    PositionArgs,
    SetTimeArgs,
    SetWeatherArgs,
    TeleportArgs,
)
from app.modules.execution.schemas.commands.base import BaseCommand


class BasePlayerCommand(BaseCommand):
    """Base class for commands of the ``player`` group; each command sets ``name`` and ``args``.

    Attributes:
        type: Always ``"player"``: the outer union picks the group by it.
    """

    type: Literal["player"]


class Position(BasePlayerCommand):
    """Read where the caller's player stands and looks."""

    name: Literal["position"]
    args: PositionArgs


class Teleport(BasePlayerCommand):
    """Move the caller's player to coordinates in the world they are in."""

    name: Literal["teleport"]
    args: TeleportArgs


class Message(BasePlayerCommand):
    """Send a chat message that only the caller's player sees."""

    name: Literal["message"]
    args: MessageArgs


class SetTime(BasePlayerCommand):
    """Set the time of day only the caller's player sees, or give back the world's time."""

    name: Literal["set_time"]
    args: SetTimeArgs


class SetWeather(BasePlayerCommand):
    """Set the weather only the caller's player sees, or give back the world's weather."""

    name: Literal["set_weather"]
    args: SetWeatherArgs


class Give(BasePlayerCommand):
    """Put items into the caller's inventory; what does not fit drops at their feet."""

    name: Literal["give"]
    args: GiveArgs


class ClearInventory(BasePlayerCommand):
    """Take every item, or one kind of item, out of the caller's inventory."""

    name: Literal["clear_inventory"]
    args: ClearInventoryArgs


class GetInventory(BasePlayerCommand):
    """Read what lies in the caller's inventory, slot by slot."""

    name: Literal["get_inventory"]
    args: GetInventoryArgs


class GetXp(BasePlayerCommand):
    """Read the caller's experience: level, progress to the next one and points."""

    name: Literal["get_xp"]
    args: GetXpArgs


class AddXp(BasePlayerCommand):
    """Add experience levels to the caller, or take them away."""

    name: Literal["add_xp"]
    args: AddXpArgs


class Effect(BasePlayerCommand):
    """Put a potion effect on the caller."""

    name: Literal["effect"]
    args: EffectArgs


class ClearEffects(BasePlayerCommand):
    """Take every potion effect, or one of them, off the caller."""

    name: Literal["clear_effects"]
    args: ClearEffectsArgs
