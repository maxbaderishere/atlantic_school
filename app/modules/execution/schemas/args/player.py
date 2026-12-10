"""Arguments of the player commands.

Player commands always act on the caller's own player: the API adds the
``player`` argument from the access token, the client cannot send it.
"""

from typing import Literal

from pydantic import Field

from app.core.config import limits
from app.modules.execution.schemas.args.base import BaseArg
from app.modules.execution.schemas.args.text import visible_text


class BasePlayerArg(BaseArg):
    """Base class for the arguments of player commands."""


class PositionArgs(BasePlayerArg):
    """Arguments for reading the caller's position (``player.position``): none."""


class TeleportArgs(BasePlayerArg):
    """Arguments for teleporting the caller (``player.teleport``).

    The player stays in the world they are in.

    Attributes:
        x: X coordinate to move to.
        y: Y coordinate to move to.
        z: Z coordinate to move to.
    """

    x: int
    y: int
    z: int


class MessageArgs(BasePlayerArg):
    """Arguments for sending a chat message to the caller (``player.message``).

    Only the caller sees the message; it is not broadcast to the server.

    Attributes:
        text: Plain text of the message, shown as is, without formatting codes.
    """

    text: visible_text(limits.max_message_length)  # type: ignore[valid-type]


TICKS_PER_DAY = 24_000
"""Ticks in a Minecraft day: a time of day is below this."""


class SetTimeArgs(BasePlayerArg):
    """Arguments for the time of day only the caller sees (``player.set_time``).

    The world and the other players keep their time.

    Attributes:
        time: Ticks from 0 to 23999 (1000 morning, 6000 noon, 13000 night,
            18000 midnight); the caller's sky stays at this time. The world's
            time again if None.
    """

    time: int | None = Field(default=None, ge=0, lt=TICKS_PER_DAY)


class SetWeatherArgs(BasePlayerArg):
    """Arguments for the weather only the caller sees (``player.set_weather``).

    The world and the other players keep their weather. There is no
    thunderstorm for one player in Bukkit.

    Attributes:
        weather: ``clear`` or ``rain`` (snow where it is cold); the world's
            weather again if None.
    """

    weather: Literal["clear", "rain"] | None = None


class GiveArgs(BasePlayerArg):
    """Arguments for giving items to the caller (``player.give``), like ``/give``.

    What does not fit into the inventory drops at the player's feet. The
    plugin refuses the items of ``FORBIDDEN_ITEMS`` and every spawn egg.

    Attributes:
        item: Item id, for example ``diamond`` or ``minecraft:oak_log``.
        count: How many, from 1 to ``MAX_ITEM_COUNT``.
    """

    item: str = Field(min_length=1)
    count: int = Field(default=1, ge=1, le=limits.max_item_count)


class ClearInventoryArgs(BasePlayerArg):
    """Arguments for taking items out of the caller's inventory (``player.clear_inventory``).

    Armour and the off hand are cleared too, like ``/clear``. Any item may be
    taken away, forbidden ones included.

    Attributes:
        item: Only this item, for example ``dirt``; everything if None.
    """

    item: str | None = Field(default=None, min_length=1)


class GetInventoryArgs(BasePlayerArg):
    """Arguments for reading the caller's inventory (``player.get_inventory``): none."""


class GetXpArgs(BasePlayerArg):
    """Arguments for reading the caller's experience (``player.get_xp``): none."""


class AddXpArgs(BasePlayerArg):
    """Arguments for adding experience levels to the caller (``player.add_xp``).

    Like ``/xp add <player> <levels> levels``; the level never goes below 0.

    Attributes:
        levels: Levels to add, negative to take them away; at most
            ``MAX_XP_LEVELS`` either way.
    """

    levels: int = Field(ge=-limits.max_xp_levels, le=limits.max_xp_levels)


class EffectArgs(BasePlayerArg):
    """Arguments for putting a potion effect on the caller (``player.effect``).

    Like ``/effect give``. The omens (``FORBIDDEN_EFFECTS`` of the plugin) are refused.

    Attributes:
        effect: Effect id, for example ``speed``.
        seconds: How long, from 1 to ``MAX_EFFECT_SECONDS``.
        level: From 1 to ``MAX_EFFECT_LEVEL``; 1 is the effect as a potion gives it.
    """

    effect: str = Field(min_length=1)
    seconds: int = Field(ge=1, le=limits.max_effect_seconds)
    level: int = Field(default=1, ge=1, le=limits.max_effect_level)


class ClearEffectsArgs(BasePlayerArg):
    """Arguments for taking potion effects off the caller (``player.clear_effects``).

    Attributes:
        effect: Only this effect, for example ``speed``; all if None.
    """

    effect: str | None = Field(default=None, min_length=1)
