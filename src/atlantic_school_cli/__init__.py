"""Atlantic School command-line entry point."""

import os
import sys
from pathlib import Path


def main() -> int:
    """Run from the checkout so the API and its relative paths work from subfolders."""
    root = Path(__file__).resolve().parents[2]
    if not (root / "app" / "cli.py").is_file():
        sys.exit("Run uv run atlantic-school from the Atlantic School checkout.")
    os.chdir(root)
    sys.path.insert(0, str(root))
    from .cli import main as run

    return run()
