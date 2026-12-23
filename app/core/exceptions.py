"""Application exceptions."""

from app.core.errors import ScheduleConflictItem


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


class WrongPasswordError(AppError):
    """The current password typed to change it is wrong; answered with 400.

    Not 401: the user is signed in, and a page renews its access token on 401.
    """

    code = "wrong_password"


class TooMuchProgressError(AppError):
    """A user's progress would be bigger than the limits allow; answered with 409."""

    code = "too_much_progress"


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


class GalleryError(AppError):
    """A request about the gallery cannot be carried out.

    Attributes:
        code: Machine-readable reason, sent in ``data.code``.
    """

    code: str


class GalleryEntryNotFoundError(GalleryError):
    """No such entry in the gallery, or the user may not see it; answered with 404.

    The same answer for an entry that does not exist and one that is not approved.
    """

    code = "gallery_entry_not_found"


class GalleryEntryChangedError(GalleryError):
    """The entry was sent again or checked since the caller has seen it; answered with 409."""

    code = "gallery_entry_changed"


class PaymentError(AppError):
    """A request about buying lessons cannot be carried out.

    Attributes:
        code: Machine-readable reason, sent in ``data.code``.
    """

    code: str


class PackageNotFoundError(PaymentError):
    """No such package, or it is not on sale; answered with 404."""

    code = "package_not_found"


class PaymentNotFoundError(PaymentError):
    """No such payment, or not the caller's; answered with 404, the same for both."""

    code = "payment_not_found"


class PaymentKeyReusedError(PaymentError):
    """The idempotency key already belongs to a payment for something else; answered with 409."""

    code = "payment_key_reused"


class TooManyPaymentsError(PaymentError):
    """The student has started too many payments without paying them; answered with 409."""

    code = "too_many_payments"


class PaymentNotPaidError(PaymentError):
    """Only a paid payment can be refunded; answered with 409."""

    code = "payment_not_paid"


class PaymentsUnavailableError(PaymentError):
    """This way to pay is switched off, or its provider did not answer; answered with 503."""

    code = "payments_unavailable"


class PaymentProviderNotFoundError(PaymentError):
    """A notification for a provider that is not on; answered with 404."""

    code = "payment_provider_not_found"


class WebhookSignatureError(PaymentError):
    """A notification is not signed by its provider; answered with 401."""

    code = "bad_signature"


class PanelError(AppError):
    """A request of the teacher's panel cannot be carried out.

    Attributes:
        code: Machine-readable reason, sent in ``data.code``.
    """

    code: str


class PersonNotFoundError(PanelError):
    """No such (active) person; answered with 404.

    The same answer for a person that does not exist and one the caller may not see.
    """

    code = "person_not_found"


class AdminRoleError(PanelError):
    """An admin's role is changed only by the command line; answered with 409."""

    code = "admin_role"


class WrongRoleError(PanelError):
    """The person has the wrong role for this place in a group; answered with 409."""

    code = "wrong_role"


class EntryKeyReusedError(PanelError):
    """The idempotency key already belongs to another entry of the balance; answered with 409."""

    code = "entry_key_reused"


class RoleInUseError(PanelError):
    """The role cannot be taken: groups (or planned lessons) still hold it; answered with 409.

    Attributes:
        groups: Names of the groups that hold the role.
        lessons: How many planned lessons that have not ended hold it.
    """

    code = "role_in_use"

    def __init__(self, groups: list[str], lessons: int) -> None:
        """Store what holds the role and describe it.

        Args:
            groups: Names of the groups that hold the role.
            lessons: How many planned lessons hold it.
        """
        parts = [f"groups: {', '.join(groups)}"] if groups else []
        if lessons:
            parts.append(f"planned lessons: {lessons}")
        super().__init__(f"The role is in use ({'; '.join(parts)})")
        self.groups = groups
        self.lessons = lessons


class GroupNotFoundError(PanelError):
    """No such group, or not the caller's; answered with 404."""

    code = "group_not_found"


class GroupNameTakenError(PanelError):
    """Another group has this name; answered with 409."""

    code = "group_name_taken"


class GroupHasLessonsError(PanelError):
    """The group has lessons (even cancelled ones) and cannot be deleted; answered with 409."""

    code = "group_has_lessons"


class IndividualGroupFullError(PanelError):
    """An individual group holds at most one student; answered with 409."""

    code = "individual_group_full"


class LessonNotFoundError(PanelError):
    """No such lesson, or not the caller's; answered with 404.

    The same answer, word for word, for a lesson that does not exist and one of another teacher.
    """

    code = "lesson_not_found"


class LessonClosedError(PanelError):
    """The lesson is not planned any more (conducted or cancelled); answered with 409."""

    code = "lesson_closed"


class LessonNotStartedError(PanelError):
    """The lesson cannot be marked conducted before it starts; answered with 409."""

    code = "lesson_not_started"


class LessonNotConductedError(PanelError):
    """Feedback is written only on a conducted lesson; answered with 409."""

    code = "lesson_not_conducted"


class ScheduleConflictError(PanelError):
    """Someone would be in two lessons at once; answered with 409.

    Attributes:
        conflicts: Who is busy and the time of the lesson that makes them busy, sorted by time.
    """

    code = "schedule_conflict"

    def __init__(self, conflicts: list[ScheduleConflictItem]) -> None:
        """Store the conflicts.

        Args:
            conflicts: The busy people and the times of their existing lessons.
        """
        super().__init__("Someone is already busy at this time")
        self.conflicts = conflicts
