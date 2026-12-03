"""Checks for text that players see: chat messages, mob names."""

from typing import Annotated

from pydantic import AfterValidator, StringConstraints


def plain_text(text: str) -> str:
    """Return the text the way the plugin shows it.

    Mirrors ``Texts.plain`` in the plugin: legacy formatting codes (``§`` and
    the character after it) are dropped, control characters such as line
    breaks become spaces, and the result is stripped.

    Args:
        text: Text from the client.

    Returns:
        The plain text.
    """
    out: list[str] = []
    chars = iter(text)
    for c in chars:
        if c == "§":
            next(chars, None)  # skip the code character that follows
        elif ord(c) < 0x20 or 0x7F <= ord(c) <= 0x9F:
            out.append(" ")
        else:
            out.append(c)
    return "".join(out).strip()


def _check_visible(text: str) -> str:
    """Reject text that would be empty once the plugin cleans it.

    Args:
        text: Text from the client.

    Returns:
        The text unchanged; the plugin cleans it itself.

    Raises:
        ValueError: Nothing visible would be left.
    """
    if not plain_text(text):
        raise ValueError("text has no visible characters")
    return text


def visible_text(max_length: int) -> type[str]:
    """Build a string type for text that players see.

    The length is checked first, so a too long text gets the usual
    "at most N characters" error; then the text must keep visible
    characters after the plugin removes formatting codes.

    Args:
        max_length: Longest text accepted.

    Returns:
        The annotated ``str`` type for a model field.
    """
    return Annotated[  # type: ignore[return-value]
        str,
        StringConstraints(min_length=1, max_length=max_length),
        AfterValidator(_check_visible),
    ]
