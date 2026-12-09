"""How ``mc`` learns about an error from the API and the plugin: internal, not exported by ``mc``.

``MCError`` carries the code the server sent (``"unknown_block"``, ``"out_of_world"``, ...) or
one ``atlantic_school._client`` derived from the response (``"signed_out"``, ``"queue_full"``, ...). It never
reaches the student: ``to_student`` turns it into one of the errors of ``mc.errors``, which the
student can catch by name. A new code of the plugin or the API is added to ``STUDENT_ERRORS``;
an unknown one becomes a plain ``MinecraftError`` that keeps the code.
"""

from atlantic_school.errors import (
    EntityGoneError,
    ForbiddenEffectError,
    ForbiddenItemError,
    MinecraftError,
    NoPathError,
    NotFoundError,
    NotYourEntityError,
    OutOfWorldError,
    ServerBusyError,
    ServerUnavailableError,
    SignedOutError,
    UnknownBlockError,
    UnknownEntityError,
    UnknownItemError,
    UnknownParticleError,
    UnknownEffectError,
    UnknownSoundError,
    WrongTypeError,
    WrongValueError,
)

__all__ = ["STUDENT_ERRORS", "MCError", "to_student"]


class MCError(Exception):
    """A command failed: what the server or the transport said, by code.

    Attributes:
        code: The server's ``data.code`` or one derived from the HTTP status; None when unknown.
        field: The argument the error is about, such as ``"x"``; None when not about one argument.
    """

    def __init__(self, message: str, code: str | None = None, field: str | None = None) -> None:
        super().__init__(message)
        self.code = code
        self.field = field


STUDENT_ERRORS: dict[str, type[MinecraftError]] = {
    "not_a_number": WrongTypeError,
    "not_a_text": WrongTypeError,
    "invalid_argument": WrongValueError,
    "too_many_blocks": WrongValueError,
    "unknown_block": UnknownBlockError,
    "unknown_entity": UnknownEntityError,
    "unknown_item": UnknownItemError,
    "forbidden_item": ForbiddenItemError,
    "unknown_particle": UnknownParticleError,
    "unknown_sound": UnknownSoundError,
    "unknown_effect": UnknownEffectError,
    "forbidden_effect": ForbiddenEffectError,
    "out_of_world": OutOfWorldError,
    "out_of_workspace": OutOfWorldError,
    "world_not_found": NotFoundError,
    "player_not_found": NotFoundError,
    "not_your_entity": NotYourEntityError,
    "entity_gone": EntityGoneError,
    "no_path": NoPathError,
    "cannot_walk": NoPathError,
    "entity_frozen": NoPathError,
    "too_far": NoPathError,
    "target_blocked": NoPathError,
    "target_in_air": NoPathError,
    "entity_stuck": NoPathError,
    "queue_full": ServerBusyError,
    "signed_out": SignedOutError,
    "unavailable": ServerUnavailableError,
    "no_plot": NotFoundError,
    # the student cleared their plot while the code ran: no narrower error fits
    "plot_reset": MinecraftError,
}
"""Code -> the error the student gets."""


def to_student(error: MCError) -> MinecraftError:
    """The error the student sees for an internal one: same message, code and field."""
    kind = STUDENT_ERRORS.get(error.code or "", MinecraftError)
    return kind(str(error), code=error.code, field=error.field)
