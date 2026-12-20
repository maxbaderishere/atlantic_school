"""Bodies of the gallery endpoints."""

from datetime import datetime
from typing import Annotated, Any, Literal

from pydantic import AfterValidator, Base64Bytes, BaseModel, ConfigDict, PositiveInt, StringConstraints

from app.modules.gallery.models import GalleryStatus
from app.modules.projects.schemas import ProjectLanguage, ProjectName

MAX_PHOTO_BYTES = 1024 * 1024
"""Largest picture; the page shrinks a bigger one before it sends it."""

TEXT_PATTERN = r"^[^\x00-\x08\x0b\x0c\x0e-\x1f\x7f]*$"
"""Text of several lines: any printable characters, tabs and line breaks."""

Description = Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000, pattern=TEXT_PATTERN)]
Note = Annotated[str, StringConstraints(strip_whitespace=True, max_length=500, pattern=TEXT_PATTERN)]


def photo_type(photo: bytes) -> str | None:
    """Return the media type of a picture by its first bytes, or None when it is not one we show.

    The type is never taken from the sender: an SVG or HTML page must not be served as a picture.
    """
    if photo.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if photo.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if photo.startswith(b"RIFF") and photo[8:12] == b"WEBP":
        return "image/webp"
    return None


def _check_photo(photo: bytes) -> bytes:
    if len(photo) > MAX_PHOTO_BYTES:
        raise ValueError(f"the picture is too large: at most {MAX_PHOTO_BYTES} bytes")
    if photo_type(photo) is None:
        raise ValueError("the picture must be a PNG, JPEG or WebP")
    return photo


Photo = Annotated[Base64Bytes, AfterValidator(_check_photo)]


class GallerySubmission(BaseModel):
    """What the author says about the project sent to the gallery.

    Attributes:
        title: Title in the gallery, 1-64 printable characters, spaces around removed.
        description: About the project, up to 1000 characters.
        photo: A PNG, JPEG or WebP in base64, up to 1 MiB. Absent: the picture sent before stays;
            null: no picture.
    """

    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={
            "examples": [{"title": "Мой замок", "description": "Четыре башни и мост"}],
        },
    )

    title: ProjectName
    description: Description = ""
    photo: Photo | None = None


class ReviewBody(BaseModel):
    """The admin's decision about an entry.

    Attributes:
        status: ``approved`` puts it in the gallery, ``rejected`` keeps or takes it out.
        revision: The ``revision`` the admin has seen; a version sent later is refused with 409.
        note: What to tell the author; kept only with ``rejected``.
    """

    model_config = ConfigDict(extra="forbid")

    status: Literal["approved", "rejected"]
    revision: PositiveInt
    note: Note = ""


class GalleryCard(BaseModel):
    """An entry in the list of the gallery.

    Attributes:
        id: Entry id.
        title: Title its author gave it.
        description: About the project; may be empty.
        language: ``python`` or ``mcconstructor``.
        author_nick: Minecraft nick of the author: the only thing others learn about them.
        has_photo: Whether ``/api/gallery/{id}/photo`` has a picture.
        submitted_at: When it was sent.
    """

    id: int
    title: str
    description: str
    language: ProjectLanguage
    author_nick: str
    has_photo: bool
    submitted_at: datetime


class GalleryEntry(GalleryCard):
    """An entry with the program.

    Attributes:
        data: The project's data as it was sent, in its envelope (``format``, ``version``).
    """

    data: dict[str, Any]


class ReviewedEntry(GalleryCard):
    """An entry as its author and the admin see it, with the state of the check.

    Attributes:
        project_id: The project it was made from.
        status: ``pending``, ``approved`` or ``rejected``.
        note: Why it was rejected, if the admin said so.
        revision: Sent back with the admin's decision.
    """

    project_id: int
    status: GalleryStatus
    note: str | None
    revision: int
