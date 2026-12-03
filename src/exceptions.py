"""Application exceptions."""


class AppError(Exception):
    """Base class for application errors.

    Attributes:
        detail: Description of the error.
    """

    def __init__(self, detail: str) -> None:
        """Store the description of the error.

        Args:
            detail: Description of the error.
        """
        super().__init__(detail)
        self.detail = detail


class RconError(AppError):
    """Error talking to the Minecraft server over RCON."""


class RconConnectionError(RconError):
    """The server could not be reached or the connection broke."""


class RconAuthError(RconError):
    """The server rejected the RCON password."""


class PluginError(AppError):
    """Error talking to the Minecraft server through the plugin."""


class PluginConnectionError(PluginError):
    """The plugin could not be reached, the connection broke or it did not answer in time."""


class PluginAuthError(PluginError):
    """The plugin rejected the API token."""


class PluginActionError(PluginError):
    """The plugin received the request but could not carry it out.

    Attributes:
        code: Machine-readable error code sent by the plugin,
            for example ``player_not_found``.
    """

    def __init__(self, code: str, detail: str) -> None:
        """Store the error code and its description.

        Args:
            code: Machine-readable error code sent by the plugin.
            detail: Human-readable description sent by the plugin.
        """
        super().__init__(detail)
        self.code = code


class CommandRejectedError(AppError):
    """The server received the command but did not carry it out.

    Attributes:
        output: The server's full response.
    """

    def __init__(self, detail: str, output: str) -> None:
        """Store the error and the server's response.

        Args:
            detail: Short description, usually the first line of the output.
            output: The server's full response.
        """
        super().__init__(detail)
        self.output = output
