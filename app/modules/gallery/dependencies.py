"""FastAPI dependencies of the gallery module."""

from typing import Annotated

from fastapi import Depends

from app.core.dependencies import DbDep
from app.modules.auth.dependencies import ActorDep
from app.modules.gallery.service import GalleryService


def get_gallery_service(actor: ActorDep, session: DbDep) -> GalleryService:
    """Return the gallery as the signed-in user sees it."""
    return GalleryService(session, actor)


GalleryServiceDep = Annotated[GalleryService, Depends(get_gallery_service)]
