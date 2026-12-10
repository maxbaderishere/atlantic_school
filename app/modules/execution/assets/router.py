"""The browser-side Python, built by the server from ``pylib/`` (``app.modules.execution.assets.bundle``).

Served under ``/static`` where the workers have always looked for them; this router comes before
the ``/static`` mount, so these paths are answered here. The isolation middleware adds
``Cache-Control: no-cache``; an unchanged file is answered ``304`` from its ``ETag``.
"""

from fastapi import APIRouter, Request, Response, status

from app.modules.execution.assets.bundle import pylib_assets

assets_router = APIRouter(tags=["frontend"])


def _serve(name: str, request: Request) -> Response:
    """The asset, or ``304`` when the browser already has these bytes."""
    asset = pylib_assets()[name]
    headers = {"ETag": asset.etag}
    if request.headers.get("If-None-Match") == asset.etag:
        return Response(status_code=status.HTTP_304_NOT_MODIFIED, headers=headers)
    return Response(asset.body, media_type=asset.media_type, headers=headers)


@assets_router.get("/static/mc.zip", include_in_schema=False)
async def mc_zip(request: Request) -> Response:
    """The student's ``mc`` package, for both workers."""
    return _serve("mc.zip", request)


@assets_router.get("/static/mcide.zip", include_in_schema=False)
async def hints_zip(request: Request) -> Response:
    """Jedi's side of the IDE hints, for the language worker."""
    return _serve("mcide.zip", request)


@assets_router.get("/static/mc-api.json", include_in_schema=False)
async def mc_api_manifest(request: Request) -> Response:
    """What ``mc`` offers, for the IDE's static hints."""
    return _serve("mc-api.json", request)
