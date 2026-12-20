"""Text players see; same cases as TextsTest.java, so the API and the plugin clean text alike."""

import pytest

from app.modules.execution.schemas.args.text import plain_text


@pytest.mark.parametrize(
    ("raw", "plain"),
    [
        ("§cred §lbold", "red bold"),
        ("one\ntwo", "one two"),
        ("  hi \t", "hi"),
        ("end§", "end"),
    ],
)
def test_plain_text(raw: str, plain: str) -> None:
    assert plain_text(raw) == plain
