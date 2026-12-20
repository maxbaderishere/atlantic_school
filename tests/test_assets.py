"""The server builds mc.zip, mcide.zip and the mc manifest from pylib/ and serves them.

The acceptance test of "a new mc function needs no front-end change": a copy of pylib/ gets a new
function, and the archive, the manifest and Jedi all offer it.
"""

import io
import json
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

import pytest
from httpx import AsyncClient

from app.modules.execution.assets.bundle import PYLIB_DIR, build_assets

NEW_FUNCTION = '''

def build_tower(x: float, z: float, height: int = 5) -> None:
    """Build a stone tower.

    Args:
        x: X of the base.
        z: Z of the base.
        height: How many blocks high.
    """
    for y in range(height):
        place(x, y, z, "stone")
'''


@pytest.fixture
def pylib_with_new_function(tmp_path: Path) -> Path:
    """A copy of pylib/ where mc.world has one more public function."""
    copy = tmp_path / "pylib"
    shutil.copytree(PYLIB_DIR, copy, ignore=shutil.ignore_patterns("__pycache__"))
    world = copy / "atlantic_school" / "world" / "blocks.py"
    source = world.read_text(encoding="utf-8")
    exported = "__all__: list[str] = ["
    assert exported in source
    source = source.replace(exported, exported + '"build_tower", ')
    world.write_text(source + NEW_FUNCTION, encoding="utf-8")
    return copy


def names_in(archive: bytes) -> set[str]:
    with zipfile.ZipFile(io.BytesIO(archive)) as opened:
        return set(opened.namelist())


def test_archives_hold_the_sources() -> None:
    assets = build_assets()
    mc_names = names_in(assets["mc.zip"].body)
    assert {
        "atlantic_school/__init__.py",
        "atlantic_school/world/blocks.py",
        "atlantic_school/_client.py",
    } <= mc_names
    assert not any("__pycache__" in name for name in mc_names)
    assert names_in(assets["mcide.zip"].body) == {"mcide_hints.py", "mcide_check.py"}


def test_same_sources_give_the_same_bytes() -> None:
    first, second = build_assets(), build_assets()
    assert {name: asset.etag for name, asset in first.items()} == {
        name: asset.etag for name, asset in second.items()
    }


def test_new_function_reaches_the_archive_and_the_manifest(pylib_with_new_function: Path) -> None:
    assets = build_assets(pylib_with_new_function)

    with zipfile.ZipFile(io.BytesIO(assets["mc.zip"].body)) as archive:
        assert "def build_tower" in archive.read("atlantic_school/world/blocks.py").decode()
    manifest = json.loads(assets["mc-api.json"].body)
    tower = next(fn for fn in manifest["functions"] if fn["name"] == "build_tower")
    assert tower["module"] == "world"
    assert tower["doc"] == "Build a stone tower."
    assert [(p["name"], p["default"], p["doc"]) for p in tower["params"]] == [
        ("x", None, "X of the base."),
        ("z", None, "Z of the base."),
        ("height", "5", "How many blocks high."),
    ]
    assert build_assets()["mc-api.json"].etag != assets["mc-api.json"].etag


def test_jedi_offers_the_new_function(pylib_with_new_function: Path, tmp_path: Path) -> None:
    # In a process of its own: this one has the real mc imported already
    script = (
        "import sys, json\n"
        f"sys.path[:0] = [{str(pylib_with_new_function)!r}]\n"
        "from mcide_hints import Hints\n"
        f"hints = Hints({str(tmp_path / 'project')!r})\n"
        "source = 'mc.world.bu'\n"
        "names = [item['name'] for item in hints.complete(source, 'main.py', 1, len(source) + 1)]\n"
        "signatures = hints.signatures('mc.world.build_tower(', 'main.py', 1, 22)\n"
        "print(json.dumps({'names': names, 'signatures': signatures}))\n"
    )
    out = subprocess.run(
        [sys.executable, "-I", "-c", script], capture_output=True, text=True, check=True
    ).stdout
    answer = json.loads(out)
    assert "build_tower" in answer["names"]
    assert "build_tower" in json.dumps(answer["signatures"])


async def test_assets_are_served_with_etags(client: AsyncClient) -> None:
    for name, media_type in [
        ("mc.zip", "application/zip"),
        ("mcide.zip", "application/zip"),
        ("mc-api.json", "application/json"),
    ]:
        response = await client.get(f"/static/{name}")
        assert response.status_code == 200, name
        assert response.headers["content-type"].startswith(media_type)
        assert response.headers["Cache-Control"] == "no-cache"
        assert response.headers["Cross-Origin-Embedder-Policy"] == "require-corp"

        again = await client.get(f"/static/{name}", headers={"If-None-Match": response.headers["etag"]})
        assert again.status_code == 304, name
