"""Saved projects: each user sees and changes only their own, the envelope and size are checked."""

from datetime import timedelta
from typing import Any

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.auth.tokens import TokenService, User
from app.modules.projects import service as project_service
from app.modules.projects.schemas import MAX_FILE_BYTES, MAX_PROJECT_BYTES
from app.modules.users.models import UserModel
from app.modules.users.service import UserService

PYTHON = {"format": "python", "version": 1, "files": {"main.py": "print('hi')\n"}}
BLOCKS = {
    "format": "mcconstructor",
    "version": 1,
    "workspace": {"blocks": {"languageVersion": 0, "blocks": [{"type": "mc_when_run", "x": 40, "y": 40}]}},
}


@pytest.fixture
async def maks(session: AsyncSession) -> UserModel:
    return await UserService(session).create_user("maks", "correct-horse", "Steve")


@pytest.fixture
async def alex(session: AsyncSession) -> UserModel:
    return await UserService(session).create_user("alex", "correct-horse", "Alex")


def headers_of(tokens: TokenService, user: UserModel) -> dict[str, str]:
    return {
        "Authorization": f"Bearer {tokens.issue(User(id=str(user.id), nick=user.mc_nick, public_id=str(user.public_id)), timedelta(hours=1))}"
    }


@pytest.fixture
def as_maks(tokens: TokenService, maks: UserModel) -> dict[str, str]:
    return headers_of(tokens, maks)


@pytest.fixture
def as_alex(tokens: TokenService, alex: UserModel) -> dict[str, str]:
    return headers_of(tokens, alex)


async def create(
    client: AsyncClient, headers: dict[str, str], name: str, data: dict[str, Any]
) -> dict[str, Any]:
    response = await client.post("/api/projects", json={"name": name, "data": data}, headers=headers)
    assert response.status_code == 201, response.text
    return response.json()


# --- Create, open, list ---


async def test_a_project_is_saved_and_opened_as_it_was(client: AsyncClient, as_maks: dict[str, str]) -> None:
    created = await create(client, as_maks, "  Дом  ", BLOCKS)

    assert created["name"] == "Дом"
    assert created["language"] == "mcconstructor"
    opened = (await client.get(f"/api/projects/{created['id']}", headers=as_maks)).json()
    assert opened["data"] == BLOCKS
    assert opened["name"] == "Дом"


async def test_the_list_has_no_data_and_filters_by_language(
    client: AsyncClient, as_maks: dict[str, str]
) -> None:
    await create(client, as_maks, "Дом", BLOCKS)
    await create(client, as_maks, "Дом", PYTHON)  # the same name in another language is fine

    everything = (await client.get("/api/projects", headers=as_maks)).json()
    python = (await client.get("/api/projects", params={"language": "python"}, headers=as_maks)).json()

    assert len(everything) == 2
    assert all("data" not in project for project in everything)
    assert [project["language"] for project in python] == ["python"]


async def test_the_latest_changed_comes_first(client: AsyncClient, as_maks: dict[str, str]) -> None:
    first = await create(client, as_maks, "Первый", PYTHON)
    await create(client, as_maks, "Второй", PYTHON)
    await client.patch(f"/api/projects/{first['id']}", json={"data": PYTHON, "revision": 1}, headers=as_maks)

    names = [project["name"] for project in (await client.get("/api/projects", headers=as_maks)).json()]

    assert names == ["Первый", "Второй"]


# --- Change, delete ---


async def test_a_project_is_renamed_and_its_data_replaced(
    client: AsyncClient, as_maks: dict[str, str]
) -> None:
    created = await create(client, as_maks, "Дом", PYTHON)
    data = {**PYTHON, "files": {"main.py": "print('bye')\n", "house.py": "SIZE = 5\n"}}

    response = await client.patch(
        f"/api/projects/{created['id']}",
        json={"name": "Замок", "data": data, "revision": 1},
        headers=as_maks,
    )

    assert response.status_code == 200
    assert response.json()["name"] == "Замок"
    assert response.json()["data"] == data


async def test_data_of_another_language_is_refused(client: AsyncClient, as_maks: dict[str, str]) -> None:
    created = await create(client, as_maks, "Дом", PYTHON)

    response = await client.patch(
        f"/api/projects/{created['id']}",
        json={"data": BLOCKS, "revision": 1},
        headers=as_maks,
    )

    assert response.status_code == 422
    assert response.json()["data"] == {"code": "wrong_format"}


async def test_an_update_needs_something_to_change(client: AsyncClient, as_maks: dict[str, str]) -> None:
    created = await create(client, as_maks, "Дом", PYTHON)

    response = await client.patch(f"/api/projects/{created['id']}", json={}, headers=as_maks)

    assert response.status_code == 422


async def test_each_change_raises_the_revision(client: AsyncClient, as_maks: dict[str, str]) -> None:
    created = await create(client, as_maks, "Дом", PYTHON)
    url = f"/api/projects/{created['id']}"

    saved = await client.patch(url, json={"data": PYTHON, "revision": 1}, headers=as_maks)
    renamed = await client.patch(url, json={"name": "Замок"}, headers=as_maks)  # a rename needs no revision

    assert created["revision"] == 1
    assert saved.json()["revision"] == 2
    assert renamed.json()["revision"] == 3
    listed = (await client.get("/api/projects", headers=as_maks)).json()
    assert listed[0]["revision"] == 3


async def test_data_from_an_older_revision_is_refused(client: AsyncClient, as_maks: dict[str, str]) -> None:
    created = await create(client, as_maks, "Дом", PYTHON)
    url = f"/api/projects/{created['id']}"
    other_tab = {**PYTHON, "files": {"main.py": "print('other tab')\n"}}
    await client.patch(url, json={"data": other_tab, "revision": 1}, headers=as_maks)

    response = await client.patch(url, json={"data": PYTHON, "revision": 1}, headers=as_maks)

    assert response.status_code == 409
    assert response.json()["data"] == {"code": "project_changed"}
    opened = (await client.get(url, headers=as_maks)).json()
    assert opened["data"] == other_tab
    assert opened["revision"] == 2


async def test_new_data_needs_a_revision(client: AsyncClient, as_maks: dict[str, str]) -> None:
    created = await create(client, as_maks, "Дом", PYTHON)

    response = await client.patch(f"/api/projects/{created['id']}", json={"data": PYTHON}, headers=as_maks)

    assert response.status_code == 422


async def test_a_deleted_project_is_gone(client: AsyncClient, as_maks: dict[str, str]) -> None:
    created = await create(client, as_maks, "Дом", PYTHON)

    assert (await client.delete(f"/api/projects/{created['id']}", headers=as_maks)).status_code == 204
    assert (await client.get(f"/api/projects/{created['id']}", headers=as_maks)).status_code == 404
    assert (await client.get("/api/projects", headers=as_maks)).json() == []


# --- Names ---


async def test_a_name_is_unique_per_language(client: AsyncClient, as_maks: dict[str, str]) -> None:
    await create(client, as_maks, "Дом", PYTHON)

    response = await client.post("/api/projects", json={"name": "Дом", "data": PYTHON}, headers=as_maks)

    assert response.status_code == 409
    assert response.json()["data"] == {"code": "name_taken"}


async def test_renaming_to_a_taken_name_is_refused(client: AsyncClient, as_maks: dict[str, str]) -> None:
    await create(client, as_maks, "Дом", PYTHON)
    other = await create(client, as_maks, "Замок", PYTHON)

    response = await client.patch(f"/api/projects/{other['id']}", json={"name": "Дом"}, headers=as_maks)
    same = await client.patch(f"/api/projects/{other['id']}", json={"name": "Замок"}, headers=as_maks)

    assert response.status_code == 409
    assert same.status_code == 200


@pytest.mark.parametrize("name", ["", "   ", "x" * 65, "line\nbreak"])
async def test_bad_names_are_refused(client: AsyncClient, as_maks: dict[str, str], name: str) -> None:
    response = await client.post("/api/projects", json={"name": name, "data": PYTHON}, headers=as_maks)

    assert response.status_code == 422


# --- Data ---


@pytest.mark.parametrize(
    "data",
    [
        {"format": "scratch", "version": 1, "workspace": {}},
        {"format": "python", "version": 0, "files": {"main.py": ""}},
        {"format": "python", "version": 1, "files": {"other.py": ""}},
        {"format": "python", "version": 1, "files": {"main.py": "", "../evil.py": ""}},
        {"format": "python", "version": 1, "files": {"main.py": 5}},
        {"format": "mcconstructor", "version": 1},
        {"format": "mcconstructor", "version": 1, "workspace": [], "extra": 1},
    ],
)
async def test_a_broken_envelope_is_refused(
    client: AsyncClient,
    as_maks: dict[str, str],
    data: dict[str, Any],
) -> None:
    response = await client.post("/api/projects", json={"name": "Дом", "data": data}, headers=as_maks)

    assert response.status_code == 422


async def test_a_too_large_project_is_refused(client: AsyncClient, as_maks: dict[str, str]) -> None:
    count = MAX_PROJECT_BYTES // MAX_FILE_BYTES + 1
    data = {**PYTHON, "files": {"main.py": ""} | {f"part{n}.py": "#" * MAX_FILE_BYTES for n in range(count)}}

    response = await client.post("/api/projects", json={"name": "Дом", "data": data}, headers=as_maks)

    assert response.status_code == 422


async def test_the_number_of_projects_is_limited(
    client: AsyncClient,
    as_maks: dict[str, str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(project_service, "MAX_PROJECTS_PER_USER", 1)
    await create(client, as_maks, "Дом", PYTHON)

    response = await client.post("/api/projects", json={"name": "Замок", "data": BLOCKS}, headers=as_maks)

    assert response.status_code == 409
    assert response.json()["data"] == {"code": "too_many_projects"}


# --- Files of a Python project ---


@pytest.mark.parametrize("name", ["mc.py", "random.py", "math.py", "turtle.py", "js.py", "__main__.py"])
async def test_a_file_cannot_hide_a_module(client: AsyncClient, as_maks: dict[str, str], name: str) -> None:
    data = {**PYTHON, "files": {"main.py": "", name: ""}}

    response = await client.post("/api/projects", json={"name": "Дом", "data": data}, headers=as_maks)

    assert response.status_code == 422
    assert "hide" in response.text


async def test_files_named_like_the_students_modules_are_fine(
    client: AsyncClient, as_maks: dict[str, str]
) -> None:
    data = {**PYTHON, "files": {"main.py": "", "house.py": "", "Random.py": "", "my_math.py": ""}}

    assert (
        await client.post("/api/projects", json={"name": "Дом", "data": data}, headers=as_maks)
    ).status_code == 201


async def test_a_too_large_file_is_refused(client: AsyncClient, as_maks: dict[str, str]) -> None:
    fits = {**PYTHON, "files": {"main.py": "#" * MAX_FILE_BYTES}}
    too_large = {**PYTHON, "files": {"main.py": "я" * (MAX_FILE_BYTES // 2 + 1)}}  # 2 bytes a letter

    assert (
        await client.post("/api/projects", json={"name": "Дом", "data": fits}, headers=as_maks)
    ).status_code == 201
    response = await client.post("/api/projects", json={"name": "Замок", "data": too_large}, headers=as_maks)
    assert response.status_code == 422


async def test_the_rules_of_python_files_are_public(client: AsyncClient) -> None:
    response = await client.get("/api/projects/python-rules")

    assert response.status_code == 200
    rules = response.json()
    assert rules["entry_file"] == "main.py"
    assert {"mc", "atlantic_school", "random", "__main__"} <= set(rules["reserved_modules"])
    assert rules["max_file_bytes"] == MAX_FILE_BYTES
    assert rules["file_name_pattern"] == r"[A-Za-z_][A-Za-z0-9_]{0,31}\.py"


# --- Whose projects ---


async def test_another_users_project_is_not_found(
    client: AsyncClient,
    as_maks: dict[str, str],
    as_alex: dict[str, str],
) -> None:
    created = await create(client, as_maks, "Дом", PYTHON)
    url = f"/api/projects/{created['id']}"

    assert (await client.get(url, headers=as_alex)).status_code == 404
    assert (await client.patch(url, json={"name": "Моё"}, headers=as_alex)).status_code == 404
    assert (await client.delete(url, headers=as_alex)).status_code == 404
    assert (await client.get("/api/projects", headers=as_alex)).json() == []
    assert (await client.get(url, headers=as_maks)).json()["name"] == "Дом"


async def test_projects_need_a_sign_in(client: AsyncClient) -> None:
    assert (await client.get("/api/projects")).status_code == 401
    assert (await client.post("/api/projects", json={"name": "Дом", "data": PYTHON})).status_code == 401
