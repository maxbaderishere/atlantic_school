"""The gallery of projects: what everyone signed in sees, what a student sends, and the admin's check."""

from typing import Annotated

from fastapi import APIRouter, Query, Response, status

from app.core.schemas import MAX_ID, ErrorResponses, PathId
from app.modules.auth.dependencies import AdminDep
from app.modules.gallery.dependencies import GalleryServiceDep
from app.modules.gallery.models import GalleryStatus
from app.modules.gallery.schemas import (
    GalleryCard,
    GalleryEntry,
    GallerySubmission,
    ReviewBody,
    ReviewedEntry,
)

gallery_router = APIRouter(tags=["gallery"], prefix="/api/gallery")

_NOT_FOUND: ErrorResponses = {
    status.HTTP_404_NOT_FOUND: {
        "description": "`data.code` = `gallery_entry_not_found`: no such entry, or the user may not see it",
    }
}
_CHANGED: ErrorResponses = {
    status.HTTP_409_CONFLICT: {
        "description": "`data.code` = `gallery_entry_changed`: the entry was sent again or checked meanwhile",
    }
}

Limit = Annotated[int, Query(ge=1, le=100)]
Offset = Annotated[int, Query(ge=0, le=MAX_ID)]


@gallery_router.get("")
async def list_gallery(
    gallery: GalleryServiceDep, limit: Limit = 24, offset: Offset = 0
) -> list[GalleryCard]:
    """List the approved projects without their data, the latest approved first."""
    return await gallery.published(limit, offset)


@gallery_router.get("/mine")
async def list_my_entries(gallery: GalleryServiceDep) -> list[ReviewedEntry]:
    """List what the user sent to the gallery, with the state of the check."""
    return await gallery.mine()


@gallery_router.put(
    "/mine/{project_id}",
    responses={status.HTTP_404_NOT_FOUND: {"description": "`data.code` = `project_not_found`"}} | _CHANGED,
)
async def submit_project(
    project_id: PathId, body: GallerySubmission, gallery: GalleryServiceDep
) -> ReviewedEntry:
    """Send the user's project, as it is saved now, to the gallery; an admin checks it first.

    Sending it again replaces what was sent before: it leaves the gallery until the new version
    is approved.
    """
    return await gallery.submit(project_id, body)


@gallery_router.delete(
    "/mine/{project_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses=_NOT_FOUND | _CHANGED,
)
async def withdraw_project(project_id: PathId, gallery: GalleryServiceDep) -> Response:
    """Take the user's project out of the gallery; the project itself stays."""
    await gallery.withdraw(project_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@gallery_router.get("/moderation")
async def list_for_moderation(
    actor: AdminDep,
    gallery: GalleryServiceDep,
    in_status: Annotated[GalleryStatus, Query(alias="status")] = "pending",
    limit: Limit = 50,
    offset: Offset = 0,
) -> list[ReviewedEntry]:
    """List everyone's entries in one status (admin only).

    The ones that wait come from the longest waiting, the decided ones from the latest decision.
    """
    return await gallery.in_status(in_status, limit, offset)


@gallery_router.post("/moderation/{entry_id}", responses=_NOT_FOUND | _CHANGED)
async def review_entry(
    actor: AdminDep,
    entry_id: PathId,
    body: ReviewBody,
    gallery: GalleryServiceDep,
) -> ReviewedEntry:
    """Approve or reject an entry (admin only), also one that was decided before."""
    return await gallery.review(entry_id, body)


@gallery_router.get("/{entry_id}", responses=_NOT_FOUND)
async def open_entry(entry_id: PathId, gallery: GalleryServiceDep) -> GalleryEntry:
    """Return an entry with its program: an approved one, the user's own, or any for an admin."""
    return await gallery.open(entry_id)


@gallery_router.get(
    "/{entry_id}/photo",
    response_class=Response,
    responses={status.HTTP_200_OK: {"content": {"image/*": {}}, "description": "The picture"}} | _NOT_FOUND,
)
async def entry_photo(entry_id: PathId, gallery: GalleryServiceDep) -> Response:
    """Return the picture of an entry; who may see the entry may see its picture."""
    photo, media_type = await gallery.photo(entry_id)
    # no-store: a picture taken out of the gallery must not stay in the browser
    headers = {"X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store"}
    return Response(photo, media_type=media_type, headers=headers)
