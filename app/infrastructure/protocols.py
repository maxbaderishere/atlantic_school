"""Interface of the Minecraft plugin client that the modules depend on."""

from typing import Any, Protocol


class Mc(Protocol):
    """Client that runs actions through the Minecraft server plugin."""

    async def request(
        self,
        action: str,
        args: dict[str, Any] | None = None,
        owner: str | None = None,
        player: str | None = None,
        plot: dict[str, Any] | None = None,
        timeout: float | None = None,
    ) -> dict[str, Any]:
        """Run an action and return its data.

        Args:
            action: Action name, for example ``world.get_block``.
            args: Action arguments.
            owner: Public id of the user the action runs for; the plugin queues
                the action under it. None for actions of the API itself.
            player: Minecraft nick of that user, whose blocks the plugin
                marks; None for actions of the API itself.
            plot: Plot of that user as ``{"world", "gx", "gz"}``; the plugin
                limits the action to it. None for actions of the API itself.
            timeout: Seconds to wait for the answer; the client's own if None.

        Returns:
            The data the plugin sent back.
        """
        ...
