"""Pages of the school site and the directory of their assets.

Each tool has its own page: ``/blocks`` (McConstructor, the block language) and
``/ide`` (Python). The root lets the student pick one, until the school site
takes its place. Pages check the sign-in themselves (``static/js/auth.js``) and
open ``/login`` when needed.
"""

from pathlib import Path

from fastapi import APIRouter
from fastapi.responses import FileResponse

STATIC_DIR = Path(__file__).resolve().parents[2] / "static"
"""Assets of the IDE, served at ``/static``; found from this file, not from the cwd."""

frontend_router = APIRouter(tags=["frontend"])


@frontend_router.get("/", include_in_schema=False)
async def index() -> FileResponse:
    """Serve the page that leads to McConstructor or to the Python IDE."""
    return FileResponse(STATIC_DIR / "home.html")


@frontend_router.get("/blocks", include_in_schema=False)
async def blocks() -> FileResponse:
    """Serve McConstructor, the block editor."""
    return FileResponse(STATIC_DIR / "blocks.html")


@frontend_router.get("/ide", include_in_schema=False)
async def ide() -> FileResponse:
    """Serve the Python IDE page."""
    return FileResponse(STATIC_DIR / "ide.html")


@frontend_router.get("/login", include_in_schema=False)
async def login_page() -> FileResponse:
    """Serve the sign-in page."""
    return FileResponse(STATIC_DIR / "login.html")
