"""The IDE page and the directory of its assets."""

from pathlib import Path

from fastapi import APIRouter
from fastapi.responses import FileResponse

STATIC_DIR = Path(__file__).resolve().parents[2] / "static"
"""Assets of the IDE, served at ``/static``; found from this file, not from the cwd."""

frontend_router = APIRouter(tags=["frontend"])


@frontend_router.get("/", include_in_schema=False)
async def index() -> FileResponse:
    """Serve the IDE page.

    Returns:
        ``static/index.html``.
    """
    return FileResponse(STATIC_DIR / "index.html")
