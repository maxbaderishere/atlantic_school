"""The token tool: python -m app.cli token."""

import pytest

from app.auth.tokens import TokenService, User
from app.cli import main
from tests.conftest import SECRET


@pytest.fixture(autouse=True)
def secret(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("JWT_SECRET", SECRET)


def test_prints_a_token_and_the_ide_link(capsys: pytest.CaptureFixture[str]) -> None:
    code = main(["token", "--user-id", "1", "--nick", "Steve", "--days", "7",
                 "--base-url", "http://pc:8000/"])

    out = capsys.readouterr().out
    link = next(line for line in out.splitlines() if line.startswith("http"))
    assert code == 0
    assert link.startswith("http://pc:8000/#token=")
    assert TokenService(SECRET).verify(link.split("#token=")[1]) == User(id="1", nick="Steve")


def test_refuses_a_bad_nick(capsys: pytest.CaptureFixture[str]) -> None:
    code = main(["token", "--user-id", "1", "--nick", "no spaces please"])

    assert code == 2
    assert "Minecraft nick" in capsys.readouterr().err
