"""The React front end's build is served under /next/ (app/modules/pages/web_router.py)."""

from pathlib import Path

import pytest
from httpx import AsyncClient

from app.modules.pages import web_router


@pytest.fixture
def dist(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """A small build in place of web/dist."""
    build = tmp_path / "dist"
    (build / "assets").mkdir(parents=True)
    (build / "index.html").write_text('<!doctype html><div id="root"></div>', encoding="utf-8")
    (build / "landing.html").write_text('<!doctype html><div id="landing"></div>', encoding="utf-8")
    (build / "assets" / "index-abc123.js").write_text("console.log(1)", encoding="utf-8")
    (build / "favicon.svg").write_text("<svg/>", encoding="utf-8")
    (tmp_path / "secret.txt").write_text("not served", encoding="utf-8")
    monkeypatch.setattr(web_router, "WEB_DIST", build)
    return build


@pytest.mark.parametrize("path", ["/next/", "/next/ide", "/next/blocks", "/next/blocks/anything"])
async def test_pages_get_the_app(client: AsyncClient, dist: Path, path: str) -> None:
    response = await client.get(path)

    assert response.status_code == 200
    assert '<div id="root">' in response.text
    assert response.headers["Cache-Control"] == "no-cache"
    assert "etag" in response.headers
    # The Python worker needs SharedArrayBuffer: no Stop and no wait() without these
    assert response.headers["Cross-Origin-Opener-Policy"] == "same-origin"
    assert response.headers["Cross-Origin-Embedder-Policy"] == "require-corp"


@pytest.mark.xfail(strict=True, reason="landing page at /")
async def test_the_site_opens_with_the_landing_page(client: AsyncClient, dist: Path) -> None:
    response = await client.get("/")

    assert response.status_code == 200
    assert '<div id="landing">' in response.text
    assert response.headers["Cache-Control"] == "no-cache"


async def test_bare_prefix_redirects(client: AsyncClient, dist: Path) -> None:
    response = await client.get("/next")

    assert response.status_code == 308
    assert response.headers["location"] == "/next/"


@pytest.mark.parametrize(
    ("path", "target"),
    [
        ("/", "/next/"),
        ("/blocks", "/next/blocks"),
        ("/ide", "/next/ide"),
        ("/login?next=%2Fblocks", "/next/login?next=%2Fblocks"),
    ],
)
async def test_old_pages_redirect_to_the_app(client: AsyncClient, dist: Path, path: str, target: str) -> None:
    response = await client.get(path)
    assert response.status_code == 307
    assert response.headers["location"] == target
    assert (await client.get(target)).status_code == 200


async def test_old_frontend_files_are_gone(client: AsyncClient) -> None:
    assert (await client.get("/static/js/auth.js")).status_code == 404


async def test_api_does_not_get_the_page_cache_policy(client: AsyncClient) -> None:
    response = await client.post("/api/auth/refresh")
    assert response.headers.get("Cache-Control") != "no-cache"


async def test_hashed_assets_are_cached_for_good(client: AsyncClient, dist: Path) -> None:
    response = await client.get("/next/assets/index-abc123.js")

    assert response.status_code == 200
    assert response.text == "console.log(1)"
    assert response.headers["Cache-Control"] == "public, max-age=31536000, immutable"
    assert response.headers["Cross-Origin-Embedder-Policy"] == "require-corp"


async def test_other_build_files_are_served(client: AsyncClient, dist: Path) -> None:
    response = await client.get("/next/favicon.svg")

    assert response.status_code == 200
    assert "immutable" not in response.headers.get("Cache-Control", "")


async def test_missing_asset_is_404_not_the_page(client: AsyncClient, dist: Path) -> None:
    assert (await client.get("/next/assets/gone-123.js")).status_code == 404


async def test_files_outside_the_build_are_not_served(client: AsyncClient, dist: Path) -> None:
    response = await client.get("/next/..%2Fsecret.txt")

    assert "not served" not in response.text


async def test_no_build_is_404(client: AsyncClient, tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(web_router, "WEB_DIST", tmp_path / "nothing")

    response = await client.get("/next/")

    assert response.status_code == 404
