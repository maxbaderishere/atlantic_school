"""The API and the McIde plugin know the same actions: a command missing in the plugin is a 502."""

import re
from collections import Counter
from pathlib import Path

from tests.test_command_examples import _all_commands

ROOT = Path(__file__).resolve().parent.parent
PLUGIN_SOURCES = ROOT / "plugin/mcide/src/main/java"
# How an action is registered: add() with its name, then the action, e.g. add("world.place", new PlaceAction())
# or add("plot.reset", reset) for an action built outside the register method
REGISTRATION = re.compile(r'\badd\(\s*"([a-z]+\.[a-z_]+)"\s*,')


# Actions the API sends itself, not commands of /api/execute: handing out a plot, clearing it
# (POST /api/plot/reset) and keeping the server whitelist to the school's nicks
API_OWN_ACTIONS = {"plot.assign", "plot.reset", "server.whitelist_sync"}


def plugin_actions() -> list[str]:
    """Names of every action the plugin registers, as written, repeats included."""
    return [
        name
        for path in sorted(PLUGIN_SOURCES.rglob("*.java"))
        for name in REGISTRATION.findall(path.read_text(encoding="utf-8"))
    ]


def test_the_plugin_registers_each_action_once() -> None:
    names = plugin_actions()

    assert names, "no registrations found: did the way actions are registered change?"
    assert [name for name, count in Counter(names).items() if count > 1] == []


def test_the_plugin_and_the_api_know_the_same_actions() -> None:
    plugin = set(plugin_actions())
    api = _all_commands()

    assert sorted(api - plugin) == [], "API commands the plugin does not know"
    assert sorted(plugin - api - API_OWN_ACTIONS) == [], "plugin actions no API command sends"


def test_the_apis_own_actions_are_no_commands() -> None:
    assert API_OWN_ACTIONS <= set(plugin_actions())
    assert API_OWN_ACTIONS & _all_commands() == set()
