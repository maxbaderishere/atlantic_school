"""Sign-in endpoints: login and password, refresh cookie with rotation, sign-out."""

from datetime import UTC, datetime, timedelta

import pytest
from httpx import AsyncClient, Response
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.auth.models import RefreshTokenModel
from app.modules.auth.router import REFRESH_COOKIE
from app.modules.auth.service import hash_token
from app.modules.users.models import UserModel
from app.modules.users.service import UserService
from tests.conftest import LOGIN_MAX_FAILURES, FakePlugin

PASSWORD = "correct-horse"
POSITION = {"type": "player", "name": "position", "args": {}}


@pytest.fixture
async def maks(session: AsyncSession) -> UserModel:
    return await UserService(session).create_user("Maks", PASSWORD, "Steve")


async def login(client: AsyncClient, username: str = "maks", password: str = PASSWORD) -> Response:
    return await client.post("/api/auth/login", data={"username": username, "password": password})


def bearer(response: Response) -> dict[str, str]:
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def refresh_cookie(response: Response) -> str:
    return response.cookies[REFRESH_COOKIE]


# --- Login ---


async def test_login_gives_an_access_token_and_a_refresh_cookie(client: AsyncClient, maks: UserModel) -> None:
    response = await login(client)

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["expires_in"] == 15 * 60
    assert body["user"] == {"id": str(maks.id), "username": "maks", "mc_nick": "Steve", "role": "student"}
    assert response.headers["Cache-Control"] == "no-store"

    cookie = response.headers["set-cookie"]
    assert cookie.startswith(f"{REFRESH_COOKIE}=")
    for attribute in ("HttpOnly", "Path=/api/auth", "SameSite=strict"):
        assert attribute in cookie


async def test_the_access_token_runs_commands_for_the_users_nick(
    client: AsyncClient,
    maks: UserModel,
    plugin: FakePlugin,
) -> None:
    response = await client.post("/api/execute", json=POSITION, headers=bearer(await login(client)))

    assert response.status_code == 200
    assert plugin.calls == [("player.position", {"player": "Steve"}, str(maks.public_id))]


async def test_me_names_the_signed_in_user(client: AsyncClient, maks: UserModel) -> None:
    response = await client.get("/api/auth/me", headers=bearer(await login(client)))

    assert response.json() == {
        "id": str(maks.id),
        "username": "maks",
        "mc_nick": "Steve",
        "role": "student",
        "name": None,
        "birth_date": None,
        "gender": None,
        "email": None,
    }


async def test_the_login_ignores_case_and_spaces(client: AsyncClient, maks: UserModel) -> None:
    assert (await login(client, username="  MAKS ")).status_code == 200


@pytest.mark.parametrize(("username", "password"), [("maks", "wrong-password"), ("nobody", PASSWORD)])
async def test_wrong_credentials_get_the_same_answer(
    client: AsyncClient,
    maks: UserModel,
    username: str,
    password: str,
) -> None:
    response = await login(client, username, password)

    assert response.status_code == 401
    assert response.json()["error"] == "Wrong username or password"
    assert REFRESH_COOKIE not in response.cookies


async def test_a_disabled_user_cannot_sign_in(
    client: AsyncClient, maks: UserModel, session: AsyncSession
) -> None:
    maks.is_active = False
    await session.commit()

    assert (await login(client)).status_code == 401


async def test_repeated_failures_lock_the_login(client: AsyncClient, maks: UserModel) -> None:
    for _ in range(LOGIN_MAX_FAILURES):
        assert (await login(client, password="wrong-password")).status_code == 401

    response = await login(client)

    assert response.status_code == 429
    assert response.json()["data"] == {"code": "too_many_attempts"}
    assert 0 < int(response.headers["Retry-After"]) <= 60


async def test_a_successful_login_clears_the_failures(client: AsyncClient, maks: UserModel) -> None:
    for _ in range(LOGIN_MAX_FAILURES - 1):
        await login(client, password="wrong-password")
    assert (await login(client)).status_code == 200

    for _ in range(LOGIN_MAX_FAILURES - 1):
        await login(client, password="wrong-password")
    assert (await login(client)).status_code == 200


async def test_swagger_asks_for_login_and_password(client: AsyncClient) -> None:
    schemes = (await client.get("/openapi.json")).json()["components"]["securitySchemes"]

    assert schemes["OAuth2PasswordBearer"]["flows"]["password"]["tokenUrl"] == "/api/auth/login"


# --- Refresh ---


async def test_refresh_gives_new_tokens_and_rotates_the_cookie(client: AsyncClient, maks: UserModel) -> None:
    first = await login(client)

    response = await client.post("/api/auth/refresh")

    assert response.status_code == 200
    assert response.json()["user"]["mc_nick"] == "Steve"
    assert refresh_cookie(response) != refresh_cookie(first)
    assert (await client.get("/api/auth/me", headers=bearer(response))).status_code == 200


async def test_refresh_needs_the_cookie(client: AsyncClient) -> None:
    response = await client.post("/api/auth/refresh")

    assert response.status_code == 401


async def test_an_unknown_cookie_is_refused_and_dropped(client: AsyncClient) -> None:
    client.cookies.set(REFRESH_COOKIE, "made-up", path="/api/auth")

    response = await client.post("/api/auth/refresh")

    assert response.status_code == 401
    assert (
        "Max-Age=0" in response.headers["set-cookie"] or "expires=" in response.headers["set-cookie"].lower()
    )


async def test_a_replaced_token_reused_at_once_is_only_refused(client: AsyncClient, maks: UserModel) -> None:
    """Two tabs refreshing at the same moment: the slower one is refused, the sign-in lives on."""
    old = refresh_cookie(await login(client))
    await client.post("/api/auth/refresh")
    current = client.cookies[REFRESH_COOKIE]

    client.cookies.set(REFRESH_COOKIE, old, path="/api/auth")
    assert (await client.post("/api/auth/refresh")).status_code == 401

    client.cookies.set(REFRESH_COOKIE, current, path="/api/auth")
    assert (await client.post("/api/auth/refresh")).status_code == 200


async def test_a_replaced_token_reused_later_revokes_the_sign_in(
    client: AsyncClient,
    maks: UserModel,
    session: AsyncSession,
) -> None:
    """A copy of an old token shows up: someone else has it, so the whole sign-in ends."""
    old = refresh_cookie(await login(client))
    await client.post("/api/auth/refresh")
    current = client.cookies[REFRESH_COOKIE]
    await session.execute(
        update(RefreshTokenModel)
        .where(RefreshTokenModel.token_hash == hash_token(old))
        .values(revoked_at=datetime.now(UTC) - timedelta(hours=1)),
    )
    await session.commit()

    client.cookies.set(REFRESH_COOKIE, old, path="/api/auth")
    assert (await client.post("/api/auth/refresh")).status_code == 401

    client.cookies.set(REFRESH_COOKIE, current, path="/api/auth")
    assert (await client.post("/api/auth/refresh")).status_code == 401


async def test_an_expired_refresh_token_is_refused(
    client: AsyncClient,
    maks: UserModel,
    session: AsyncSession,
) -> None:
    await login(client)
    await session.execute(
        update(RefreshTokenModel).values(expires_at=datetime.now(UTC) - timedelta(minutes=1))
    )
    await session.commit()

    assert (await client.post("/api/auth/refresh")).status_code == 401


async def test_the_refresh_token_is_stored_only_as_a_hash(
    client: AsyncClient,
    maks: UserModel,
    session: AsyncSession,
) -> None:
    token = refresh_cookie(await login(client))

    stored = (await session.execute(select(RefreshTokenModel.token_hash))).scalars().all()

    assert stored == [hash_token(token)]


async def test_the_refresh_token_is_not_an_access_token(client: AsyncClient, maks: UserModel) -> None:
    token = refresh_cookie(await login(client))

    response = await client.post("/api/execute", json=POSITION, headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == 401


# --- Logout ---


async def test_logout_ends_the_sign_in(client: AsyncClient, maks: UserModel) -> None:
    old = refresh_cookie(await login(client))

    response = await client.post("/api/auth/logout")

    assert response.status_code == 204
    client.cookies.set(REFRESH_COOKIE, old, path="/api/auth")
    assert (await client.post("/api/auth/refresh")).status_code == 401


async def test_a_new_password_signs_out_everywhere(
    client: AsyncClient,
    maks: UserModel,
    session: AsyncSession,
) -> None:
    await login(client)

    await UserService(session).set_password("maks", "brand-new-password")

    assert (await client.post("/api/auth/refresh")).status_code == 401
    assert (await login(client)).status_code == 401
    assert (await login(client, password="brand-new-password")).status_code == 200


# --- Registration ---

NEW_USER = {"username": "Alex", "password": "correct-horse", "mc_nick": "Alex_2"}


async def register(client: AsyncClient, **changes: str) -> Response:
    return await client.post("/api/auth/register", json=NEW_USER | changes)


async def test_registration_creates_the_user_and_signs_in(client: AsyncClient, session: AsyncSession) -> None:
    response = await register(client)

    assert response.status_code == 201
    body = response.json()
    assert body["user"]["username"] == "alex"
    assert body["user"]["mc_nick"] == "Alex_2"
    assert "HttpOnly" in response.headers["set-cookie"]

    stored = (await session.execute(select(UserModel).where(UserModel.username == "alex"))).scalar_one()
    assert stored.password_hash.startswith("$argon2id$")
    assert (await client.post("/api/auth/refresh")).status_code == 200
    assert (await login(client, "alex", NEW_USER["password"])).status_code == 200


async def test_the_registered_token_runs_commands_for_the_new_nick(
    client: AsyncClient,
    plugin: FakePlugin,
) -> None:
    response = await client.post("/api/execute", json=POSITION, headers=bearer(await register(client)))

    assert response.status_code == 200
    assert plugin.calls[0][1] == {"player": "Alex_2"}


@pytest.mark.parametrize(
    ("changes", "code"),
    [
        ({"username": "MAKS"}, "username_taken"),
        ({"mc_nick": "steve"}, "nick_taken"),
    ],
)
async def test_registration_refuses_a_taken_login_or_nick(
    client: AsyncClient,
    maks: UserModel,
    changes: dict[str, str],
    code: str,
) -> None:
    response = await register(client, **changes)

    assert response.status_code == 409
    assert response.json()["data"] == {"code": code}
    assert REFRESH_COOKIE not in response.cookies


@pytest.mark.parametrize(
    ("changes", "field"),
    [
        ({"username": "ab"}, "username"),
        ({"username": "maks!"}, "username"),
        ({"password": "short"}, "password"),
        ({"password": "x" * 129}, "password"),
        ({"mc_nick": "bad nick"}, "mc_nick"),
        ({"mc_nick": "a_very_long_minecraft_nick"}, "mc_nick"),
    ],
)
async def test_registration_validates_the_fields(
    client: AsyncClient,
    session: AsyncSession,
    changes: dict[str, str],
    field: str,
) -> None:
    response = await register(client, **changes)

    assert response.status_code == 422
    assert [error["loc"] for error in response.json()["data"]["errors"]] == [["body", field]]
    assert (await session.execute(select(UserModel))).first() is None
