"""The React front end (``web/``), built into ``web/dist`` and served under ``/next/``.

This router serves it when the API runs outside Docker. In Docker the front end is a service of its own
(``web/Dockerfile``, ``web/Caddyfile``) that serves the build the same way and sits in front of the API,
so the API image has no ``web/dist`` and this router is never reached there.

``/`` is the landing page of the school: ``landing.html`` of the same build, apart from the app.

A file of the build is served as is;
any other path is a page of the app, which its router draws, so it gets ``index.html``.
Files under ``assets/`` have a hash in their names: they never change and are cached for good.
``index.html`` gets ``Cache-Control: no-cache`` from the isolation middleware, so a new build is
picked up on the next load.
"""

from fastapi import APIRouter, HTTPException, Request, status
from fastapi.responses import FileResponse, RedirectResponse

from app.core.config import PROJECT_ROOT

WEB_DIST = PROJECT_ROOT / "web" / "dist"
"""The build of ``web/`` (``npm run build``); outside Docker only."""

WEB_PREFIX = "/next"

IMMUTABLE = "public, max-age=31536000, immutable"
"""Cache-Control of hashed build files."""

PYTHON_WORKER = "assets/py-worker-"
"""The script that runs the student's Python (``web/src/core/worker/py-worker.ts``)."""

PYODIDE_URL = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/"
"""Where the worker loads Python from: ``PYODIDE_URL`` of ``web/src/core/config.ts``."""


def python_worker_policy(host: str) -> str:
    """Return the Content-Security-Policy of the Python worker.

    Python reaches the browser through ``js``, so without it the student's code could call the API
    as whoever runs it (the refresh cookie is sent by the browser) or send data to another site.
    ``web/Caddyfile`` and ``web/vite.config.ts`` send the same (``tests/test_worker_csp.py``).

    Args:
        host: Host and port of the site; a path is allowed only after a host, not after ``'self'``.
    """
    return (
        "default-src 'none'; "
        f"script-src 'self' {PYODIDE_URL} 'wasm-unsafe-eval'; "
        f"connect-src {host}/api/execute {host}/api/events {host}/static/mc.zip {PYODIDE_URL}; "
        "worker-src 'none'"
    )


web_router = APIRouter(tags=["frontend"])


NOT_BUILT = "The React front end is not built: npm run build in web/"


@web_router.get("/", include_in_schema=False)
async def landing_page() -> FileResponse:
    """The page for parents the site opens with."""
    landing = WEB_DIST / "landing.html"
    if not landing.is_file():
        raise HTTPException(status.HTTP_404_NOT_FOUND, NOT_BUILT)
    return FileResponse(landing)


@web_router.get(WEB_PREFIX, include_in_schema=False)
async def web_root() -> RedirectResponse:
    """The app's paths are below ``/next/``."""
    return RedirectResponse(f"{WEB_PREFIX}/", status_code=status.HTTP_308_PERMANENT_REDIRECT)


@web_router.get(WEB_PREFIX + "/{path:path}", include_in_schema=False)
async def web_app(path: str, request: Request) -> FileResponse:
    """A file of the build, or ``index.html`` for a page of the app."""
    dist = WEB_DIST.resolve()
    index = dist / "index.html"
    if not index.is_file():
        raise HTTPException(status.HTTP_404_NOT_FOUND, NOT_BUILT)
    file = (dist / path).resolve()
    if path and file.is_file() and file.is_relative_to(dist):
        if path.startswith(PYTHON_WORKER) and file.suffix == ".js":
            # Not cached for good: the hash of the file does not change with the policy
            policy = python_worker_policy(request.headers["host"])
            return FileResponse(
                file, headers={"Content-Security-Policy": policy, "Cache-Control": "no-cache"}
            )
        headers = {"Cache-Control": IMMUTABLE} if file.relative_to(dist).parts[0] == "assets" else None
        return FileResponse(file, headers=headers)
    if path.startswith("assets/"):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No such file in the build")
    return FileResponse(index)
