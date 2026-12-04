"""Examples of game commands, kept in ``command_examples.json`` next to this module.

The same file documents the commands for people (open it to see a request body)
and fills the examples of ``POST /api/execute`` in Swagger. A test checks that
every example is a valid command and every command has an example.
"""

import json
from pathlib import Path

from fastapi.openapi.models import Example

EXAMPLES_FILE = Path(__file__).with_name("command_examples.json")


def load_command_examples() -> dict[str, Example]:
    """Read the command examples.

    Returns:
        OpenAPI example objects (``summary``, optional ``description``, ``value``)
        keyed by example id, such as ``world.place``.
    """
    return json.loads(EXAMPLES_FILE.read_text(encoding="utf-8"))
