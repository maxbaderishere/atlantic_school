"""The token of the student's program: it runs game commands and opens nothing else.

The program can read its own token (``js.mcToken``), so whoever runs somebody else's code must
not hand it their account.
"""

import pytest
from httpx import AsyncClient

from tests.panel import School, school

__all__ = ["school"]  # the fixture

PLACE = {"type": "world", "name": "place", "args": {"x": 0, "y": 64, "z": 0, "block": "stone"}}


async def run_token(client: AsyncClient, auth: dict[str, str]) -> dict[str, str]:
    """Headers of a program started by the signed-in user."""
    response = await client.post("/api/auth/run-token", headers=auth)
    assert response.status_code == 200, response.text
    assert response.headers["Cache-Control"] == "no-store"
    return {"Authorization": f"Bearer {response.json()['run_token']}"}


@pytest.mark.xfail(strict=True, reason="run token")
async def test_a_program_runs_game_commands(client: AsyncClient, school: School) -> None:
    program = await run_token(client, school.headers(await school.person("maks")))

    assert (await client.post("/api/execute", json=PLACE, headers=program)).status_code == 200


@pytest.mark.xfail(strict=True, reason="run token")
@pytest.mark.parametrize(
    ("method", "url"),
    [
        ("GET", "/api/auth/me"),
        ("POST", "/api/auth/run-token"),
        ("GET", "/api/projects"),
        ("GET", "/api/people"),
        ("GET", "/api/payments"),
        ("POST", "/api/plot/reset"),
    ],
)
async def test_a_program_of_an_admin_opens_nothing_else(
    client: AsyncClient, school: School, method: str, url: str
) -> None:
    program = await run_token(client, school.headers(await school.person("boss", "admin")))

    assert (await client.request(method, url, headers=program)).status_code == 401


@pytest.mark.xfail(strict=True, reason="run token")
async def test_a_stranger_gets_no_run_token(client: AsyncClient) -> None:
    assert (await client.post("/api/auth/run-token")).status_code == 401
