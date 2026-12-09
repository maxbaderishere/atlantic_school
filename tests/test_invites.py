"""Invite codes: storage, normalization and single use."""

import re
from datetime import UTC, datetime

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.db.models import InviteModel
from app.repositories.invites import InviteRepository
from app.services.invites import InviteService, hash_invite, new_invite_code

CODE_FORMAT = re.compile(r"^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$")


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
