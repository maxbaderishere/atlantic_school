"""The browser lets the Python worker reach only what a program needs.

The policy is the header of the worker's own script. Three servers send it: the API
(``web_router.py``), Caddy in Docker (``web/Caddyfile``) and Vite in development.
"""

import re
from pathlib import Path

import pytest
from httpx import AsyncClient

from app.modules.pages import web_router

WEB = Path(__file__).parent.parent / "web"


@pytest.fixture
def dist(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """A small build in place of web/dist."""
    (tmp_path / "assets").mkdir()
    (tmp_path / "index.html").write_text("<!doctype html>", encoding="utf-8")
    for name in ("py-worker-abc.js", "index-abc.js"):
        (tmp_path / "assets" / name).write_text("1", encoding="utf-8")
    monkeypatch.setattr(web_router, "WEB_DIST", tmp_path)
    return tmp_path


def pyodide_url() -> str:
    found = re.search(r'PYODIDE_URL = "([^"]+)"', (WEB / "src/core/config.ts").read_text(encoding="utf-8"))
    assert found
    return found[1]


def expected(host: str) -> str:
    cdn = pyodide_url()
    return (
        "default-src 'none'; "
        f"script-src 'self' {cdn} 'wasm-unsafe-eval'; "
        f"connect-src {host}/api/execute {host}/api/events {host}/static/mc.zip {cdn}; "
        "worker-src 'none'"
    )


@pytest.mark.xfail(strict=True, reason="worker CSP")
async def test_a_program_reaches_only_game_commands(client: AsyncClient, dist: Path) -> None:
    response = await client.get("/next/assets/py-worker-abc.js")

    assert response.headers["Content-Security-Policy"] == expected("test")
    # The policy is not in the hash of the file: a cached copy would keep an old one
    assert response.headers["Cache-Control"] == "no-cache"


async def test_other_files_have_no_policy_of_the_worker(client: AsyncClient, dist: Path) -> None:
    response = await client.get("/next/assets/index-abc.js")

    assert "Content-Security-Policy" not in response.headers


@pytest.mark.xfail(strict=True, reason="worker CSP")
def test_caddy_sends_the_same_policy() -> None:
    caddyfile = (WEB / "Caddyfile").read_text(encoding="utf-8")

    assert f'header @pyworker Content-Security-Policy "{expected("{http.request.hostport}")}"' in caddyfile


@pytest.mark.xfail(strict=True, reason="worker CSP")
def test_vite_sends_the_same_policy() -> None:
    config = (WEB / "vite.config.ts").read_text(encoding="utf-8")

    assert expected("${host}").replace(pyodide_url(), "${PYODIDE_URL}") in config
