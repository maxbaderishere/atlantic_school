"""Creating users and the user command line."""

import re
from pathlib import Path
from typing import Any

import pytest
from sqlalchemy import create_engine
from sqlalchemy.ext.asyncio import AsyncSession

from app.cli import main
from app.core.db.base import Base
from app.core.exceptions import PluginConnectionError, UserExistsError
from app.modules.auth.passwords import verify_password
from app.modules.users.service import UserService


async def test_creates_a_user_with_a_hashed_password(session: AsyncSession) -> None:
    user = await UserService(session).create_user("Maks", "secret1", "Steve")

    assert user.username == "maks"
    assert user.password_hash != "secret1"
    assert verify_password(user.password_hash, "secret1")


@pytest.mark.parametrize(
    ("username", "password", "nick", "message"),
    [
        ("ma", "secret1", "Steve", "valid login"),
        ("maks!", "secret1", "Steve", "valid login"),
        ("maks", "short", "Steve", "at least"),
        ("maks", "secret1", "bad nick", "Minecraft nick"),
        ("maks", "x" * 129, "Steve", "at most"),
    ],
)
async def test_refuses_invalid_users(
    session: AsyncSession,
    username: str,
    password: str,
    nick: str,
    message: str,
) -> None:
    with pytest.raises(ValueError, match=message):
        await UserService(session).create_user(username, password, nick)


@pytest.mark.parametrize(("username", "nick"), [("MAKS", "Alex"), ("other", "Steve"), ("other", "STEVE")])
async def test_login_and_nick_are_unique(session: AsyncSession, username: str, nick: str) -> None:
    users = UserService(session)
    await users.create_user("maks", "secret1", "Steve")

    with pytest.raises(UserExistsError, match="already taken"):
        await users.create_user(username, "secret1", nick)


def test_verify_refuses_a_missing_user() -> None:
    assert not verify_password(None, "anything")


@pytest.fixture
def database(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    db = tmp_path / "cli.db"
    engine = create_engine(f"sqlite:///{db.as_posix()}")
    Base.metadata.create_all(engine)
    engine.dispose()
    monkeypatch.setenv("DATABASE_URL", f"sqlite+aiosqlite:///{db.as_posix()}")


def test_cli_creates_a_user_and_changes_the_password(
    database: None,
    capsys: pytest.CaptureFixture[str],
) -> None:
    assert main(["create-user", "--username", "maks", "--nick", "Steve", "--password", "secret1"]) == 0
    assert "Created user maks" in capsys.readouterr().out

    assert main(["set-password", "--username", "maks", "--password", "secret2"]) == 0
    assert "Password of maks changed" in capsys.readouterr().out


def test_cli_reports_invalid_input(database: None, capsys: pytest.CaptureFixture[str]) -> None:
    code = main(["create-user", "--username", "maks", "--nick", "bad nick", "--password", "secret1"])

    assert code == 2
    assert "Minecraft nick" in capsys.readouterr().err


def test_cli_asks_the_password_twice(
    database: None,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    answers = iter(["secret1", "different"])
    monkeypatch.setattr("getpass.getpass", lambda prompt="": next(answers))

    assert main(["create-user", "--username", "maks", "--nick", "Steve"]) == 2
    assert "do not match" in capsys.readouterr().err


def test_cli_creates_invites(database: None, capsys: pytest.CaptureFixture[str]) -> None:
    assert main(["create-invite", "--count", "3"]) == 0

    lines = capsys.readouterr().out.splitlines()
    assert len(lines) == 3
    assert len(set(lines)) == 3
    assert all(re.fullmatch(r"[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}", line) for line in lines)


class _StubClient:
    """Stands in for ``McClient`` in the CLI: answers as told or raises."""

    def __init__(self, error: Exception | None = None) -> None:
        self.error = error
        self.closed = False

    async def request(self, action: str, args: dict[str, Any] | None = None, **_: Any) -> dict[str, Any]:
        if self.error is not None:
            raise self.error
        return {"added": 1, "removed": 0}

    async def close(self) -> None:
        self.closed = True


def test_cli_syncs_the_whitelist(
    database: None,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    main(["create-user", "--username", "maks", "--nick", "Steve", "--password", "secret1"])
    assert "sync-whitelist" in capsys.readouterr().err
    client = _StubClient()
    monkeypatch.setattr("app.cli._plugin_client", lambda: client)

    assert main(["sync-whitelist"]) == 0

    assert "Whitelist synced: 1 nick(s), added 1, removed 0" in capsys.readouterr().out
    assert client.closed


def test_cli_reports_an_unreachable_plugin(
    database: None,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    client = _StubClient(PluginConnectionError("down"))
    monkeypatch.setattr("app.cli._plugin_client", lambda: client)

    assert main(["sync-whitelist"]) == 1

    assert "down" in capsys.readouterr().err
    assert client.closed


def test_cli_refuses_too_many_invites(database: None) -> None:
    assert main(["create-invite", "--count", "101"]) == 2
