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


class AuthenticationError(AppError):
    """The request has no access token, or the token is invalid or expired."""


class QueueFullError(AppError):
    """The user already has as many commands in flight as the limit allows.

    Attributes:
        retry_after: Whole seconds the client should wait before trying again.
    """

    def __init__(self, detail: str, retry_after: int) -> None:
        """Store the description and the suggested pause.

        Args:
            detail: Description of the error.
            retry_after: Whole seconds the client should wait before trying again.
        """
        super().__init__(detail)
        self.retry_after = retry_after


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
