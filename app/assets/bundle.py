"""What the browser loads of ``pylib/``, built by the server from the sources.

- ``mc.zip``: the student's ``mc`` package, unpacked by both workers (``mc/`` at the archive root);
- ``mcide.zip``: Jedi's side of the IDE hints (``mcide_hints.py``, ``mcide_check.py``);
- ``mc-api.json``: the manifest of ``mc`` for the IDE's static hints (``app.assets.mc_api``).

They are built once per process from what is on disk, so they always match the code the server
runs: no archive or manifest to rebuild by hand after editing ``pylib``. Each has an ``ETag``
from its bytes, so a browser downloads it again only when it changed.
"""

import hashlib
import io
import zipfile
from dataclasses import dataclass
from functools import cache
from pathlib import Path

from app.assets import mc_api

PYLIB_DIR = Path(__file__).resolve().parents[2] / "pylib"
"""Sources of the browser-side Python, found from this file, not from the cwd."""

HINTS_MODULES = ("mcide_hints.py", "mcide_check.py")
"""Modules of the language worker, at the root of ``mcide.zip``."""

ZIP_DATE = (1980, 1, 1, 0, 0, 0)
"""A fixed time for every archive entry: the same sources give the same bytes and ETag."""


@dataclass(frozen=True)
class Asset:
    """One file the browser loads."""

    body: bytes
    media_type: str

    @property
    def etag(self) -> str:
        """A strong ETag from the bytes."""
        return f'"{hashlib.sha256(self.body).hexdigest()[:32]}"'


def _zip(files: dict[str, bytes]) -> bytes:
    """A deterministic zip archive of the given name -> bytes."""
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for name in sorted(files):
            info = zipfile.ZipInfo(name, date_time=ZIP_DATE)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            archive.writestr(info, files[name])
    return buffer.getvalue()


def build_assets(pylib_dir: Path = PYLIB_DIR) -> dict[str, Asset]:
    """Builds the three files from the sources.

    Args:
        pylib_dir: The folder with ``mc/`` and the hints modules.

    Returns:
        File name (served at ``/static/<name>``) -> its contents.
    """
    mc_dir = pylib_dir / "mc"
    package = {f"mc/{path.relative_to(mc_dir).as_posix()}": path.read_bytes()
               for path in sorted(mc_dir.rglob("*.py")) if "__pycache__" not in path.parts}
    hints = {name: (pylib_dir / name).read_bytes() for name in HINTS_MODULES}
    manifest = mc_api.to_json(mc_api.build(mc_dir)).encode()
    return {
        "mc.zip": Asset(_zip(package), "application/zip"),
        "mcide.zip": Asset(_zip(hints), "application/zip"),
        "mc-api.json": Asset(manifest, "application/json"),
    }


@cache
def pylib_assets() -> dict[str, Asset]:
    """The files of this process: built on first use (or at startup) and kept."""
    return build_assets()
