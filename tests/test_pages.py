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
