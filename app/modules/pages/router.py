"""Redirect the old page URLs to the React app under ``/next/``."""

from fastapi import APIRouter, Request, status
from fastapi.responses import RedirectResponse

from app.modules.pages.web_router import WEB_PREFIX

frontend_router = APIRouter(tags=["frontend"])


@frontend_router.get("/", include_in_schema=False)
@frontend_router.get("/blocks", include_in_schema=False)
@frontend_router.get("/ide", include_in_schema=False)
@frontend_router.get("/login", include_in_schema=False)
async def redirect_to_app(request: Request) -> RedirectResponse:
    target = WEB_PREFIX + request.url.path
    if request.url.query:
        target += f"?{request.url.query}"
    return RedirectResponse(target, status_code=status.HTTP_307_TEMPORARY_REDIRECT)
