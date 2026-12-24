"""Roles: student, teacher, admin. The role is read from the database, never from the token."""

import importlib
from collections.abc import AsyncIterator
from datetime import timedelta
from pathlib import Path
from typing import Annotated, Any

import pytest
from fastapi import Depends, FastAPI
from httpx import ASGITransport, AsyncClient
from sqlalchemy import create_engine, text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.cli import main
from app.core.db.base import Base
from app.core.dependencies import get_db
from app.core.exception_handlers import register_exception_handlers
from app.modules.auth.dependencies import get_token_service
from app.modules.auth.tokens import TokenService, User
from app.modules.users.models import UserModel
from app.modules.users.roles import Role
from app.modules.users.service import UserService

PASSWORD = "correct-horse"


async def make_user(session: AsyncSession, username: str, role: Role, nick: str) -> UserModel:
    """Create a user and give them the role straight in the table."""
    user = await UserService(session).create_user(username, PASSWORD, nick)
    user.role = role
    await session.commit()
    return user


def token_for(tokens: TokenService, user: UserModel) -> dict[str, str]:
    principal = User(id=str(user.id), nick=user.mc_nick, public_id=str(user.public_id))
    return {"Authorization": f"Bearer {tokens.issue(principal, timedelta(hours=1))}"}


@pytest.fixture
async def guarded(
    tokens: TokenService,
    sessions: async_sessionmaker[AsyncSession],
) -> AsyncIterator[AsyncClient]:
    """A small app with one route for staff and one for admins."""
    deps = importlib.import_module("app.modules.auth.dependencies")
    staff_dep, admin_dep = deps.get_staff, deps.get_admin
    application = FastAPI()
    register_exception_handlers(application)

    @application.get("/staff")
    async def staff(actor: Annotated[Any, Depends(staff_dep)]) -> dict[str, Any]:
        return {"id": actor.id}

    @application.get("/admin")
    async def admin(actor: Annotated[Any, Depends(admin_dep)]) -> dict[str, Any]:
        return {"id": actor.id}

    async def session_override() -> AsyncIterator[AsyncSession]:
        async with sessions() as db:
            yield db

    application.dependency_overrides[get_db] = session_override
    application.dependency_overrides[get_token_service] = lambda: tokens
    async with AsyncClient(transport=ASGITransport(app=application), base_url="http://test") as http:
        yield http


async def test_a_new_user_is_a_student_without_a_name(session: AsyncSession) -> None:
    user = await UserService(session).create_user("maks", PASSWORD, "Steve")

    assert user.role == "student"
    assert user.name is None


@pytest.mark.parametrize(
    ("role", "staff_status", "admin_status"),
    [
        ("student", 403, 403),
        ("teacher", 200, 403),
        ("admin", 200, 200),
    ],
)
async def test_routes_let_in_by_role(
    guarded: AsyncClient,
    session: AsyncSession,
    tokens: TokenService,
    role: Role,
    staff_status: int,
    admin_status: int,
) -> None:
    user = await make_user(session, "maks", role, "Steve")
    headers = token_for(tokens, user)

    assert (await guarded.get("/staff", headers=headers)).status_code == staff_status
    assert (await guarded.get("/admin", headers=headers)).status_code == admin_status


async def test_a_refusal_has_the_forbidden_code(
    guarded: AsyncClient,
    session: AsyncSession,
    tokens: TokenService,
) -> None:
    user = await make_user(session, "maks", "student", "Steve")

    response = await guarded.get("/staff", headers=token_for(tokens, user))

    assert response.status_code == 403
    assert response.json()["data"] == {"code": "forbidden"}


@pytest.mark.parametrize("path", ["/staff", "/admin"])
async def test_a_guest_gets_401(guarded: AsyncClient, path: str) -> None:
    assert (await guarded.get(path)).status_code == 401


async def test_a_user_who_is_gone_or_disabled_gets_401(
    guarded: AsyncClient,
    session: AsyncSession,
    tokens: TokenService,
) -> None:
    user = await make_user(session, "maks", "admin", "Steve")
    headers = token_for(tokens, user)
    user.is_active = False
    await session.commit()

    assert (await guarded.get("/admin", headers=headers)).status_code == 401

    await session.delete(user)
    await session.commit()
    assert (await guarded.get("/admin", headers=headers)).status_code == 401


async def test_a_dismissed_teacher_loses_access_with_the_same_token(
    guarded: AsyncClient,
    session: AsyncSession,
    tokens: TokenService,
) -> None:
    user = await make_user(session, "maks", "teacher", "Steve")
    headers = token_for(tokens, user)
    assert (await guarded.get("/staff", headers=headers)).status_code == 200

    user.role = "student"
    await session.commit()

    assert (await guarded.get("/staff", headers=headers)).status_code == 403


# --- The role in the sign-in answers ---


@pytest.mark.parametrize("role", ["student", "teacher", "admin"])
async def test_login_and_me_tell_the_role(client: AsyncClient, session: AsyncSession, role: Role) -> None:
    await make_user(session, "maks", role, "Steve")

    login = await client.post("/api/auth/login", data={"username": "maks", "password": PASSWORD})
    me = await client.get("/api/auth/me", headers={"Authorization": f"Bearer {login.json()['access_token']}"})

    assert login.json()["user"]["role"] == role
    assert me.json()["role"] == role


async def test_refresh_tells_the_current_role(client: AsyncClient, session: AsyncSession) -> None:
    user = await make_user(session, "maks", "student", "Steve")
    await client.post("/api/auth/login", data={"username": "maks", "password": PASSWORD})
    user.role = "teacher"
    await session.commit()

    refreshed = await client.post("/api/auth/refresh")

    assert refreshed.json()["user"]["role"] == "teacher"


async def test_registration_makes_a_student(client: AsyncClient) -> None:
    response = await client.post(
        "/api/auth/register",
        json={
            "username": "newbie",
            "password": PASSWORD,
            "mc_nick": "Newbie",
        },
    )

    assert response.status_code == 201
    assert response.json()["user"]["role"] == "student"


# --- Command line ---


@pytest.fixture
def database(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    db = tmp_path / "cli.db"
    engine = create_engine(f"sqlite:///{db.as_posix()}")
    Base.metadata.create_all(engine)
    engine.dispose()
    monkeypatch.setenv("DATABASE_URL", f"sqlite+aiosqlite:///{db.as_posix()}")
    return db


def stored_role(db: Path, username: str) -> str:
    engine = create_engine(f"sqlite:///{db.as_posix()}")
    try:
        with engine.connect() as connection:
            return connection.execute(
                text("SELECT role FROM users WHERE username = :u"), {"u": username}
            ).scalar_one()
    finally:
        engine.dispose()


@pytest.mark.parametrize("role", ["teacher", "admin", "student"])
def test_cli_sets_a_role(database: Path, capsys: pytest.CaptureFixture[str], role: Role) -> None:
    assert main(["create-user", "--username", "maks", "--nick", "Steve", "--password", "secret1"]) == 0

    assert main(["set-role", "--username", "Maks", "--role", role]) == 0

    assert stored_role(database, "maks") == role
    assert role in capsys.readouterr().out


def test_cli_refuses_an_unknown_role_or_user(database: Path, capsys: pytest.CaptureFixture[str]) -> None:
    assert main(["create-user", "--username", "maks", "--nick", "Steve", "--password", "secret1"]) == 0
    capsys.readouterr()

    assert main(["set-role", "--username", "nobody", "--role", "teacher"]) == 2
    assert "nobody" in capsys.readouterr().err
    with pytest.raises(SystemExit):
        main(["set-role", "--username", "maks", "--role", "principal"])
    assert stored_role(database, "maks") == "student"


# --- Migration ---


def test_users_from_before_roles_become_students(tmp_path: Path) -> None:
    from alembic import command
    from alembic.config import Config

    root = Path(__file__).resolve().parents[1]
    db = tmp_path / "roles.db"
    config = Config(str(root / "alembic.ini"))
    config.set_main_option("script_location", str(root / "migrations"))
    config.set_main_option("sqlalchemy.url", f"sqlite+aiosqlite:///{db.as_posix()}")
    command.upgrade(config, "7c1e5b9a3d20")
    engine = create_engine(f"sqlite:///{db.as_posix()}")
    try:
        with engine.begin() as connection:
            connection.execute(
                text(
                    "INSERT INTO users (username, password_hash, mc_nick, is_active, public_id) "
                    "VALUES ('maks', 'x', 'Steve', 1, 'aaaaaaaaaaaa4aaa8aaaaaaaaaaaaaaa')",
                )
            )

        command.upgrade(config, "head")

        with engine.connect() as connection:
            rows = connection.execute(text("SELECT role, name FROM users")).all()
    finally:
        engine.dispose()

    assert rows == [("student", None)]


# --- Security ---


@pytest.mark.parametrize("extra", [{"role": "admin"}, {"name": "Teacher Anna"}])
async def test_registration_refuses_a_role_or_a_name(client: AsyncClient, extra: dict[str, str]) -> None:
    body = {"username": "newbie", "password": PASSWORD, "mc_nick": "Newbie", **extra}

    response = await client.post("/api/auth/register", json=body)

    assert response.status_code == 422


def test_cli_logs_a_role_change_without_names(
    database: Path,
    caplog: pytest.LogCaptureFixture,
    capsys: pytest.CaptureFixture[str],
) -> None:
    assert (
        main(["create-user", "--username", "secretname", "--nick", "SecretNick", "--password", "secret1"])
        == 0
    )

    with caplog.at_level("INFO"):
        assert main(["set-role", "--username", "secretname", "--role", "teacher"]) == 0
        assert main(["set-role", "--username", "secretname", "--role", "teacher"]) == 0

    logged = "\n".join(record.getMessage() for record in caplog.records)
    role_events = [
        record.getMessage() for record in caplog.records if record.name == "app.modules.people.service"
    ]
    assert len(role_events) == 1
    assert "changed from student to teacher from the command line" in role_events[0]
    assert "secretname" not in logged
    assert "SecretNick" not in logged
