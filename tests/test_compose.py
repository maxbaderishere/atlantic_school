"""What docker-compose.yml passes to the API container and which ports it opens."""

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


def test_closing_registration_in_env_reaches_the_api():
    """The admin sets REGISTRATION_INVITE_REQUIRED=true in .env, and the site asks for a code."""
    assert re.search(
        r"^      REGISTRATION_INVITE_REQUIRED: \$\{REGISTRATION_INVITE_REQUIRED:-false\}$",
        _service("api"),
        re.MULTILINE,
    )


@pytest.mark.xfail(strict=True, reason="direct Minecraft port")
def test_players_join_minecraft_by_the_server_address():
    """A player enters the server's own address without a port and gets into the game."""
    assert re.search(r'^      - "25565:25565"$', _service("mc"), re.MULTILINE)


@pytest.mark.parametrize("port", [25575, 8765])
def test_rcon_and_the_plugin_socket_stay_on_localhost(port: int):
    """Nobody outside the host reaches the server console or the plugin."""
    published = re.findall(rf'^      - "(.*{port}:{port})"$', _service("mc"), re.MULTILINE)
    assert published == [f"127.0.0.1:{port}:{port}"]
