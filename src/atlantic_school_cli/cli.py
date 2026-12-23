"""Development, validation and administration commands."""

import argparse
import asyncio
import shutil
import subprocess
import sys

from app import cli
from app.core.config import PROJECT_ROOT

from . import doctor


def _dev(args: argparse.Namespace) -> int:
    if not 1 <= args.port <= 65535:
        raise ValueError("port must be between 1 and 65535")
    return subprocess.run(
        [sys.executable, "-m", "uvicorn", "main:app", "--reload", "--port", str(args.port)],
        cwd=PROJECT_ROOT,
        check=False,
    ).returncode


def _validate(args: argparse.Namespace) -> int:
    web = PROJECT_ROOT / "web"
    node = shutil.which("node")
    if not node or not (web / "node_modules/vitest/vitest.mjs").is_file():
        raise ValueError("install Node.js and run npm install in web/ before validating lessons")
    python = subprocess.run(
        [sys.executable, "-m", "pytest", "tests/test_python_lessons.py"], cwd=PROJECT_ROOT, check=False
    )
    lessons = subprocess.run([node, "scripts/vitest.mjs", "run", "tests/lessons"], cwd=web, check=False)
    return python.returncode or lessons.returncode


def main(argv: list[str] | None = None) -> int:
    """Run a school command and return its exit code."""
    parser = argparse.ArgumentParser(prog="atlantic-school", description="Atlantic School")
    commands = cli.add_commands(parser)
    dev = commands.add_parser("dev", help="start the local API with automatic reload")
    dev.add_argument("--port", type=int, default=8000, help="local port (default 8000)")
    dev.set_defaults(run=_dev)
    check = commands.add_parser("doctor", help="check the database, Redis and Minecraft (McIde)")
    check.set_defaults(run=lambda args: asyncio.run(doctor.check()))
    lessons = commands.add_parser("lessons", help="work with course lessons")
    validate = lessons.add_subparsers(required=True).add_parser("validate", help="test lessons and solutions")
    validate.set_defaults(run=_validate)
    return cli.run(parser, argv)
