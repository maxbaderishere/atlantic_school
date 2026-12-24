"""Invite codes: storage, normalization and single use."""

import re
from datetime import UTC, datetime

import pytest
from httpx import AsyncClient, Response
from pydantic import SecretStr
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.config import AuthSettings
from app.modules.auth.invite_repository import InviteRepository
from app.modules.auth.invites import InviteService, hash_invite, new_invite_code
from app.modules.auth.models import InviteModel
from app.modules.users.models import UserModel
from app.modules.users.service import UserService
from tests.conftest import LOGIN_MAX_FAILURES, SECRET

CODE_FORMAT = re.compile(r"^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$")
NEW_USER = {"username": "alex", "password": "correct-horse", "mc_nick": "Alex_2"}


@pytest.fixture
def auth_settings() -> AuthSettings:
    """Like the shared fixture, but registration needs an invite code."""
    return AuthSettings(
        jwt_secret=SecretStr(SECRET),
        login_max_failures=LOGIN_MAX_FAILURES,
        login_lock_seconds=60,
        refresh_reuse_grace_seconds=30,
        registration_invite_required=True,
    )


async def new_invite(session: AsyncSession) -> str:
    """Create one invite code and return it in the printed form."""
    return (await InviteService(session).create(1))[0]


async def register(client: AsyncClient, **changes: object) -> Response:
    """Register ``NEW_USER`` with some fields changed."""
    return await client.post("/api/auth/register", json=NEW_USER | changes)


def test_code_format() -> None:
    for _ in range(50):
        assert CODE_FORMAT.match(new_invite_code())


def test_hash_ignores_case_spaces_and_dashes() -> None:
    assert hash_invite("abcd efgh") == hash_invite("ABCD-EFGH")


async def test_create_stores_hashes_not_codes(session: AsyncSession) -> None:
    codes = await InviteService(session).create(2)

    assert len(codes) == 2
    assert all(CODE_FORMAT.match(code) for code in codes)
    stored = set((await session.execute(select(InviteModel.code_hash))).scalars())
    assert stored == {hash_invite(code) for code in codes}
    assert not stored & set(codes)


async def test_claim_works_once(sessions: async_sessionmaker[AsyncSession]) -> None:
    async with sessions() as db:
        (code,) = await InviteService(db).create(1)
    now = datetime.now(UTC)

    async with sessions() as db:
        first = await InviteRepository(db).claim(hash_invite(code), now)
        await db.commit()
    async with sessions() as db:
        second = await InviteRepository(db).claim(hash_invite(code), now)

    assert first is not None
    assert second is None


async def test_claim_of_an_unknown_code_is_none(session: AsyncSession) -> None:
    assert await InviteRepository(session).claim(hash_invite("ZZZZ-ZZZZ"), datetime.now(UTC)) is None


@pytest.mark.parametrize("count", [0, 101])
async def test_create_refuses_a_bad_count(session: AsyncSession, count: int) -> None:
    with pytest.raises(ValueError):
        await InviteService(session).create(count)


async def test_register_with_a_valid_code(client: AsyncClient, session: AsyncSession) -> None:
    code = await new_invite(session)

    response = await register(client, invite_code=code)

    assert response.status_code == 201
    user_id = (await session.execute(select(UserModel.id).where(UserModel.username == "alex"))).scalar_one()
    invite = (await session.execute(select(InviteModel))).scalar_one()
    assert invite.used_by == user_id
    assert invite.used_at is not None


async def test_register_without_a_code(client: AsyncClient, session: AsyncSession) -> None:
    response = await register(client)

    assert response.status_code == 400
    assert response.json()["data"] == {"code": "invalid_invite"}
    assert (await session.execute(select(UserModel))).first() is None


async def test_register_with_an_unknown_code(client: AsyncClient) -> None:
    response = await register(client, invite_code="ZZZZ-ZZZZ")

    assert response.status_code == 400
    assert response.json()["data"] == {"code": "invalid_invite"}


async def test_a_refused_registration_keeps_the_invite(client: AsyncClient, session: AsyncSession) -> None:
    await UserService(session).create_user("maks", "correct-horse", "Steve")
    code = await new_invite(session)

    taken = await register(client, invite_code=code, mc_nick="steve")
    ok = await register(client, invite_code=code)

    assert taken.status_code == 409
    assert taken.json()["data"] == {"code": "nick_taken"}
    assert ok.status_code == 201


async def test_an_invite_works_only_once(client: AsyncClient, session: AsyncSession) -> None:
    code = await new_invite(session)

    first = await register(client, invite_code=code)
    second = await register(client, invite_code=code, username="bob", mc_nick="Bob_1")

    assert first.status_code == 201
    assert second.status_code == 400
    assert second.json()["data"] == {"code": "invalid_invite"}
    assert (await session.execute(select(UserModel).where(UserModel.username == "bob"))).first() is None


async def test_the_invite_ignores_case_spaces_and_dashes(client: AsyncClient, session: AsyncSession) -> None:
    code = await new_invite(session)
    typed = " " + code.replace("-", " ").lower() + " "

    response = await register(client, invite_code=typed)

    assert response.status_code == 201


async def test_registration_info_says_a_code_is_needed(client: AsyncClient) -> None:
    response = await client.get("/api/auth/registration")

    assert response.status_code == 200
    assert response.json() == {"invite_required": True}


async def test_registration_info_says_no_code_when_off(
    client: AsyncClient, auth_settings: AuthSettings
) -> None:
    auth_settings.registration_invite_required = False

    response = await client.get("/api/auth/registration")

    assert response.json() == {"invite_required": False}
