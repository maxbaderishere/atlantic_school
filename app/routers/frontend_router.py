"""Pages of the school site and the directory of their assets.

Each tool has its own page (``/ide``, later ``/blocks``); the root is reserved
for the school site and leads to the IDE for now. Pages check the sign-in
themselves (``static/js/auth.js``) and open ``/login`` when needed.
"""

from pathlib import Path

from fastapi import APIRouter
from fastapi.responses import FileResponse, RedirectResponse

STATIC_DIR = Path(__file__).resolve().parents[2] / "static"
"""Assets of the IDE, served at ``/static``; found from this file, not from the cwd."""

frontend_router = APIRouter(tags=["frontend"])


@frontend_router.get("/", include_in_schema=False)
async def index() -> RedirectResponse:
    """Lead to the IDE until the school site exists."""
    return RedirectResponse("/ide")


@frontend_router.get("/ide", include_in_schema=False)
async def ide() -> FileResponse:
    """Serve the Python IDE page."""
    return FileResponse(STATIC_DIR / "ide.html")


@frontend_router.get("/login", include_in_schema=False)
async def login_page() -> FileResponse:
    """Serve the sign-in page."""
    return FileResponse(STATIC_DIR / "login.html")
