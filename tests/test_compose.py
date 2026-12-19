"""What docker-compose.yml passes from .env to the API container."""

import re
from pathlib import Path

import pytest

COMPOSE = Path(__file__).parent.parent / "docker-compose.yml"


def _service(name: str) -> str:
    """Return the text of one service: from its name to the next key of the same level."""
    text = COMPOSE.read_text(encoding="utf-8")
    match = re.search(rf"^  {name}:\n((?:(?:    .*)?\n)+)", text, re.MULTILINE)
    assert match, f"no service {name} in docker-compose.yml"
    return match[1]


@pytest.mark.xfail(strict=True, reason="pass REGISTRATION_INVITE_REQUIRED to the api container")
def test_closing_registration_in_env_reaches_the_api():
    """The admin sets REGISTRATION_INVITE_REQUIRED=true in .env, and the site asks for a code."""
    assert re.search(
        r"^      REGISTRATION_INVITE_REQUIRED: \$\{REGISTRATION_INVITE_REQUIRED:-false\}$",
        _service("api"),
        re.MULTILINE,
    )
