"""Helpers of the teacher panel tests: people with roles, their tokens and groups made through the API."""

from collections.abc import Mapping
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any, Literal, overload

import pytest
from httpx import AsyncClient, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.auth.passwords import hash_password
from app.modules.auth.tokens import TokenService, User
from app.modules.users.models import UserModel

type JsonObject = dict[str, Any]

PASSWORD = "correct-horse"
PASSWORD_HASH = hash_password(PASSWORD)
"""Hashed once: Argon2 is slow on purpose, and the people of these tests never sign in."""

FUTURE = datetime(2040, 3, 5, tzinfo=UTC)
"""A Monday far ahead: a lesson there has not started, whatever the time of day the tests run."""

PAST = datetime(2021, 3, 1, tzinfo=UTC)
"""A Monday long ago: a lesson there has started and ended."""


def when(base: datetime, day: int = 0, hour: int = 10, minute: int = 0) -> datetime:
    """Return a moment ``day`` days after ``base`` at ``hour``:``minute`` UTC."""
    return base.replace(hour=hour, minute=minute) + timedelta(days=day)


class School:
    """A small school for a test: people of every role and the calls the panel makes.

    Attributes:
        client: The application's HTTP client.
        session: A session to prepare and inspect the database.
    """

    def __init__(self, client: AsyncClient, session: AsyncSession, tokens: TokenService) -> None:
        self.client = client
        self.session = session
        self._tokens = tokens

    async def person(
        self, username: str, role: str = "student", nick: str | None = None, name: str | None = None
    ) -> UserModel:
        """Create a user with a role (written straight into the table) and, maybe, a name."""
        user = UserModel(
            username=username,
            password_hash=PASSWORD_HASH,
            mc_nick=nick or username.capitalize(),
            role=role,
            name=name,
        )
        self.session.add(user)
        await self.session.commit()
        return user

    def headers(self, user: UserModel) -> dict[str, str]:
        """Return the bearer header of a token issued to the user (it carries no role)."""
        principal = User(id=str(user.id), nick=user.mc_nick, public_id=str(user.public_id))
        return {"Authorization": f"Bearer {self._tokens.issue(principal, timedelta(hours=1))}"}

    async def change(self, user: UserModel, **fields: Any) -> None:
        """Change columns of a user straight in the table, as the database would after an admin's action."""
        for key, value in fields.items():
            setattr(user, key, value)
        await self.session.commit()

    async def group(
        self,
        admin: UserModel,
        name: str,
        teacher: UserModel,
        students: list[UserModel] | None = None,
    ) -> dict[str, Any]:
        """Create a group through the API as the admin and return its JSON."""
        response = await self.client.post(
            "/api/groups",
            json={"name": name, "teacher_id": teacher.id, "member_ids": [s.id for s in students or []]},
            headers=self.headers(admin),
        )
        assert response.status_code == 201, response.text
        return response.json()

    @overload
    async def lessons(
        self,
        who: UserModel,
        group_id: int,
        starts: datetime,
        minutes: int = 60,
        *,
        expect: Literal[201] = 201,
        **extra: object,
    ) -> list[JsonObject]: ...

    @overload
    async def lessons(
        self,
        who: UserModel,
        group_id: int,
        starts: datetime,
        minutes: int = 60,
        *,
        expect: Literal[403, 404, 409],
        **extra: object,
    ) -> JsonObject: ...

    async def lessons(
        self,
        who: UserModel,
        group_id: int,
        starts: datetime,
        minutes: int = 60,
        expect: int = 201,
        **extra: object,
    ) -> list[JsonObject] | JsonObject:
        """Create lessons through the API as ``who`` and return their JSON (``expect`` is the status)."""
        body = {
            "group_id": group_id,
            "starts_at": starts.isoformat(),
            "ends_at": (starts + timedelta(minutes=minutes)).isoformat(),
            **extra,
        }
        response = await self.client.post("/api/lessons", json=body, headers=self.headers(who))
        assert response.status_code == expect, response.text
        return response.json()

    async def lesson(
        self,
        who: UserModel,
        group_id: int,
        starts: datetime,
        minutes: int = 60,
        **extra: object,
    ) -> JsonObject:
        """Create one lesson through the API and return its JSON."""
        return (await self.lessons(who, group_id, starts, minutes, expect=201, **extra))[0]

    async def post(
        self, who: UserModel, url: str, body: Mapping[str, object] | list[dict[str, object]] | None = None
    ) -> Response:
        """POST as ``who``."""
        return await self.client.post(url, json=body, headers=self.headers(who))

    async def patch(self, who: UserModel, url: str, body: dict[str, Any]) -> Any:
        """PATCH as ``who``."""
        return await self.client.patch(url, json=body, headers=self.headers(who))

    async def conduct(self, who: UserModel, lesson: dict[str, Any]) -> dict[str, Any]:
        """Mark the lesson conducted through the API and return its JSON."""
        response = await self.post(who, f"/api/lessons/{lesson['id']}/conduct")
        assert response.status_code == 200, response.text
        return response.json()

    async def cancel(
        self, who: UserModel, lesson: dict[str, Any], scope: str = "one"
    ) -> list[dict[str, Any]]:
        """Cancel the lesson through the API and return the lessons that changed."""
        response = await self.post(who, f"/api/lessons/{lesson['id']}/cancel", {"scope": scope})
        assert response.status_code == 200, response.text
        return response.json()

    async def calendar(self, who: UserModel, **query: Any) -> list[dict[str, Any]]:
        """List the lessons ``who`` sees in a wide range around ``FUTURE`` and ``PAST``."""
        params = {
            "from": (PAST - timedelta(days=1)).isoformat(),
            "to": (PAST + timedelta(days=90)).isoformat(),
        } | query
        response = await self.client.get("/api/lessons", params=params, headers=self.headers(who))
        assert response.status_code == 200, response.text
        return response.json()

    async def future_calendar(self, who: UserModel, **query: Any) -> list[dict[str, Any]]:
        """List the lessons ``who`` sees in the 90 days from ``FUTURE``."""
        params = {
            "from": (FUTURE - timedelta(days=1)).isoformat(),
            "to": (FUTURE + timedelta(days=90)).isoformat(),
        }
        response = await self.client.get("/api/lessons", params=params | query, headers=self.headers(who))
        assert response.status_code == 200, response.text
        return response.json()


@dataclass
class World:
    """A school with two teachers, their groups and students.

    Attributes:
        admin: An admin.
        anna: A teacher; teaches ``alpha`` (bob, cat).
        olga: A teacher; teaches ``beta`` (dan).
        bob: A student of ``alpha``.
        cat: A student of ``alpha``.
        dan: A student of ``beta``.
        alpha: Anna's group, as the API shows it.
        beta: Olga's group, as the API shows it.
    """

    admin: UserModel
    anna: UserModel
    olga: UserModel
    bob: UserModel
    cat: UserModel
    dan: UserModel
    alpha: dict[str, Any]
    beta: dict[str, Any]


@pytest.fixture
async def world(school: School) -> World:
    admin = await school.person("boss", "admin")
    anna = await school.person("anna", "teacher", nick="Annie")
    olga = await school.person("olga", "teacher", nick="Olly")
    bob = await school.person("bob")
    cat = await school.person("cat")
    dan = await school.person("dan")
    alpha = await school.group(admin, "Alpha", anna, [bob, cat])
    beta = await school.group(admin, "Beta", olga, [dan])
    return World(admin, anna, olga, bob, cat, dan, alpha, beta)


@pytest.fixture
def school(client: AsyncClient, session: AsyncSession, tokens: TokenService) -> School:
    return School(client, session, tokens)
