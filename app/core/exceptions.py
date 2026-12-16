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


class ForbiddenError(AppError):
    """The user is signed in but their role does not allow this; answered with 403."""

    code = "forbidden"


class UserExistsError(AppError):
    """The login or the Minecraft nick of a new user is already taken; answered with 409.

    Attributes:
        code: ``username_taken`` or ``nick_taken``, sent in ``data.code``,
            so the page can point at the field.
    """

    def __init__(self, detail: str, code: str) -> None:
        """Store the description and which field is taken.

        Args:
            detail: Description of the error.
            code: ``username_taken`` or ``nick_taken``.
        """
        super().__init__(detail)
        self.code = code


class TooManyRequestsError(AppError):
    """The client must wait before trying again; answered with 429 and ``Retry-After``.

    Attributes:
        code: Machine-readable reason, sent in ``data.code``.
        retry_after: Whole seconds the client should wait before trying again.
    """

    code = "too_many_requests"

    def __init__(self, detail: str, retry_after: int) -> None:
        """Store the description and the suggested pause.

        Args:
            detail: Description of the error.
            retry_after: Whole seconds the client should wait before trying again.
        """
        super().__init__(detail)
        self.retry_after = retry_after


class PlotResetCooldownError(TooManyRequestsError):
    """The user reset their plot a moment ago and must wait before the next reset."""


class QueueFullError(TooManyRequestsError):
    """The user already has as many commands in flight as the limit allows."""

    code = "queue_full"


class LoginThrottledError(TooManyRequestsError):
    """Too many failed sign-ins for this username; wait before the next attempt."""

    code = "too_many_attempts"


class NoPlotError(AppError):
    """The user has no plot yet: they get one on their first join of the server; answered with 409."""

    code = "no_plot"


class InvalidInviteError(AppError):
    """The invite code is missing, unknown or already used; answered with 400."""

    code = "invalid_invite"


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


class ProjectError(AppError):
    """A request about a saved project cannot be carried out.

    Attributes:
        code: Machine-readable reason, sent in ``data.code``.
    """

    code = "project_error"


class ProjectNotFoundError(ProjectError):
    """The user has no project with this id; answered with 404.

    Another user's project is "not found" as well, so ids do not reveal whose projects exist.
    """

    code = "project_not_found"


class ProjectNameTakenError(ProjectError):
    """The user already has a project with this name in this language; answered with 409."""

    code = "name_taken"


class ProjectLimitError(ProjectError):
    """The user has as many projects as allowed; answered with 409."""

    code = "too_many_projects"


class ProjectChangedError(ProjectError):
    """The project changed since the revision the new data was made from; answered with 409.

    Another tab or device saved it in between: the page offers to open the saved version.
    """

    code = "project_changed"


class ProjectFormatError(ProjectError):
    """The project's data is of another language than the project; answered with 422."""

    code = "wrong_format"
