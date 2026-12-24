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


@pytest.mark.parametrize(
    "line", ["SITE_URL: ${SITE_URL:-http://localhost:8080}", "PAYMENTS_FAKE: ${PAYMENTS_FAKE:-false}"]
)
def test_the_settings_of_payments_in_env_reach_the_api(line: str):
    """The admin sets up payments in .env, and the site sells lessons."""
    assert f"      {line}\n" in _service("api")


@pytest.mark.parametrize(
    "line",
    [
        "PAYPAL_CLIENT_ID: ${PAYPAL_CLIENT_ID:-}",
        "PAYPAL_SECRET: ${PAYPAL_SECRET:-}",
        "PAYPAL_WEBHOOK_ID: ${PAYPAL_WEBHOOK_ID:-}",
        "PAYPAL_SANDBOX: ${PAYPAL_SANDBOX:-true}",
    ],
)
def test_the_settings_of_paypal_in_env_reach_the_api(line: str):
    """The admin copies the keys from PayPal into .env, and the site takes PayPal."""
    assert f"      {line}\n" in _service("api")


@pytest.mark.parametrize("name", ["MERCADOPAGO_ACCESS_TOKEN", "MERCADOPAGO_WEBHOOK_SECRET"])
def test_the_settings_of_mercado_pago_in_env_reach_the_api(name: str):
    """The admin copies the keys from Mercado Pago into .env, and the site takes Pix and cards."""
    assert f"      {name}: ${{{name}:-}}\n" in _service("api")


def test_players_join_minecraft_by_the_server_address():
    """A player enters the server's own address without a port and gets into the game."""
    assert re.search(r'^      - "25565:25565"$', _service("mc"), re.MULTILINE)


def test_players_see_school_branding_in_the_server_list():
    """Players recognize the school by its icon and Portuguese greeting."""
    mc = _service("mc")
    assert r'MOTD: "§a§lAtlantic School§r\n§fSeu código, §aseu mundo!"' in mc
    assert 'ICON: "/icon.png"' in mc
    assert 'OVERRIDE_ICON: "true"' in mc
    assert "./assets/server-icon.png:/icon.png:ro" in mc
    icon = (COMPOSE.parent / "assets/server-icon.png").read_bytes()
    assert icon.startswith(b"\x89PNG\r\n\x1a\n")
    assert icon[16:24] == (64).to_bytes(4, "big") * 2


def test_strangers_do_not_see_who_is_playing():
    """The server list shows how many play, not their nicknames: a nickname is enough to join."""
    assert re.search(r'^      HIDE_ONLINE_PLAYERS: "TRUE"$', _service("mc"), re.MULTILINE)


@pytest.mark.parametrize("port", [25575, 8765])
def test_rcon_and_the_plugin_socket_stay_on_localhost(port: int):
    """Nobody outside the host reaches the server console or the plugin."""
    published = re.findall(rf'^      - "(.*{port}:{port})"$', _service("mc"), re.MULTILINE)
    assert published == [f"127.0.0.1:{port}:{port}"]


@pytest.mark.xfail(strict=True, reason="stop grace period")
def test_the_world_is_saved_before_minecraft_is_killed():
    """The admin stops the containers: Docker waits for the world to be saved, not its usual 10 s."""
    assert re.search(r"^    stop_grace_period: 2m$", _service("mc"), re.MULTILINE)
