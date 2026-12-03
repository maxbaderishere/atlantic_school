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
