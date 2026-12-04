"""Pages of the site: the choice of editor, McConstructor and the Python IDE."""

import pytest
from httpx import AsyncClient


async def test_root_offers_both_editors(client: AsyncClient) -> None:
    response = await client.get("/")

    assert response.status_code == 200
    assert 'href="/blocks"' in response.text
    assert 'href="/ide"' in response.text


@pytest.mark.parametrize(("path", "script"), [
    ("/blocks", "/static/js/constructor/main.js"),
    ("/ide", "/static/js/main.js"),
])
async def test_editor_pages_are_cross_origin_isolated(client: AsyncClient, path: str, script: str) -> None:
    response = await client.get(path)

    assert response.status_code == 200
    assert script in response.text
    # Without these the worker has no SharedArrayBuffer: no Stop and no wait()
    assert response.headers["Cross-Origin-Opener-Policy"] == "same-origin"
    assert response.headers["Cross-Origin-Embedder-Policy"] == "require-corp"


@pytest.mark.parametrize("path", ["/blocks", "/static/js/constructor/registry.js", "/static/css/ide.css"])
async def test_pages_and_assets_are_revalidated_on_every_load(client: AsyncClient, path: str) -> None:
    response = await client.get(path)

    assert response.status_code == 200
    # A browser holding some old modules next to new ones cannot start the page
    assert response.headers["Cache-Control"] == "no-cache"
    assert "etag" in response.headers


async def test_an_unchanged_asset_is_answered_304(client: AsyncClient) -> None:
    first = await client.get("/static/js/app-shell.js")

    again = await client.get("/static/js/app-shell.js", headers={"If-None-Match": first.headers["etag"]})

    assert again.status_code == 304


async def test_api_answers_get_no_cache_control_from_the_middleware(client: AsyncClient) -> None:
    response = await client.post("/api/auth/refresh")

    assert response.headers.get("Cache-Control") != "no-cache"
