"""Helpers of the teacher panel tests: people with roles, their tokens and groups made through the API."""

from datetime import timedelta
from typing import Any

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.auth.tokens import TokenService, User
from app.modules.users.models import UserModel
from app.modules.users.service import UserService

PASSWORD = "correct-horse"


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

    async def person(self, username: str, role: str = "student", nick: str | None = None, name: str | None = None) -> UserModel:
        """Create a user with a role (written straight into the table) and, maybe, a name."""
        user = await UserService(self.session).create_user(username, PASSWORD, nick or username.capitalize())
        user.role = role
        user.name = name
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
        self, admin: UserModel, name: str, teacher: UserModel, students: list[UserModel] | None = None,
    ) -> dict[str, Any]:
        """Create a group through the API as the admin and return its JSON."""
        response = await self.client.post(
            "/api/groups",
            json={"name": name, "teacher_id": teacher.id, "member_ids": [s.id for s in students or []]},
            headers=self.headers(admin),
        )
        assert response.status_code == 201, response.text
        return response.json()


@pytest.fixture
def school(client: AsyncClient, session: AsyncSession, tokens: TokenService) -> School:
    return School(client, session, tokens)
