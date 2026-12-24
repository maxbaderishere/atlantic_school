"""The profile page: what a family tells about the student, and changing the login and the email."""

from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from httpx import AsyncClient, Response

from app.modules.users.models import UserModel
from tests.conftest import LOGIN_MAX_FAILURES
from tests.panel import FUTURE, PASSWORD, School, World, school, when, world  # noqa: F401  (the fixtures)

ABOUT = {"name": "Макс Петров", "birth_date": "2015-03-14", "gender": "boy"}
PROFILE, LOGIN, EMAIL = "/api/auth/me", "/api/auth/username", "/api/auth/email"

profile_api = pytest.mark.xfail(strict=True, reason="profile page: the server part")


async def profile(school: School, who: UserModel) -> dict[str, Any]:
    response = await school.client.get(PROFILE, headers=school.headers(who))
    assert response.status_code == 200, response.text
    return response.json()


async def put(school: School, who: UserModel, url: str, body: dict[str, Any]) -> Response:
    return await school.client.put(url, json=body, headers=school.headers(who))


async def change_login(school: School, who: UserModel, username: str, current: str = PASSWORD) -> Response:
    return await put(school, who, LOGIN, {"current_password": current, "username": username})


async def change_email(school: School, who: UserModel, email: str, current: str = PASSWORD) -> Response:
    return await put(school, who, EMAIL, {"current_password": current, "email": email})


async def sign_in(client: AsyncClient, username: str) -> Response:
    return await client.post("/api/auth/login", data={"username": username, "password": PASSWORD})


# --- About me ---


@profile_api
async def test_a_family_fills_in_who_the_student_is(school: School) -> None:
    bob = await school.person("bob")
    before = await profile(school, bob)
    assert {key: before[key] for key in ABOUT} == {"name": None, "birth_date": None, "gender": None}

    response = await school.patch(bob, PROFILE, ABOUT)

    assert response.status_code == 200, response.text
    assert response.json() == before | ABOUT
    assert await profile(school, bob) == before | ABOUT


@profile_api
async def test_what_is_not_sent_stays_and_null_clears(school: School) -> None:
    bob = await school.person("bob")
    await school.patch(bob, PROFILE, ABOUT)

    changed = await school.patch(bob, PROFILE, {"name": "  Максим  ", "gender": None})

    assert {key: changed.json()[key] for key in ABOUT} == {
        "name": "Максим",
        "birth_date": "2015-03-14",
        "gender": None,
    }


@profile_api
@pytest.mark.parametrize(
    "body",
    [
        {},
        {"name": "   "},
        {"name": "x" * 65},
        {"birth_date": "1899-12-31"},
        {"birth_date": (datetime.now(UTC) + timedelta(days=2)).date().isoformat()},
        {"birth_date": "14.03.2015"},
        {"gender": "robot"},
        {"role": "admin"},
        {"username": "boss"},
    ],
)
async def test_a_wrong_profile_changes_nothing(school: School, body: dict[str, Any]) -> None:
    bob = await school.person("bob", name="Боб")

    assert (await school.patch(bob, PROFILE, body)).status_code == 422

    assert (await profile(school, bob))["name"] == "Боб"


@profile_api
async def test_the_teacher_sees_the_name_but_no_birthday_or_email(world: World, school: School) -> None:
    await school.patch(world.bob, PROFILE, ABOUT)
    await change_email(school, world.bob, "mother@example.com")

    lesson = await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 1))

    assert "Макс Петров" in [person["name"] for person in lesson["participants"]]
    assert "2015-03-14" not in str(lesson)
    assert "mother@example.com" not in str(lesson)


# --- The login ---


@profile_api
async def test_the_new_login_opens_the_account_and_the_old_one_does_not(school: School) -> None:
    bob = await school.person("bob")

    response = await change_login(school, bob, " Bob.Builder ")

    assert response.status_code == 200, response.text
    assert response.json()["username"] == "bob.builder"
    assert (await sign_in(school.client, "bob")).status_code == 401
    assert (await sign_in(school.client, "bob.builder")).status_code == 200


@profile_api
async def test_a_new_login_keeps_this_device_signed_in(school: School) -> None:
    bob = await school.person("bob")
    await sign_in(school.client, "bob")

    assert (await change_login(school, bob, "builder")).status_code == 200

    renewed = await school.client.post("/api/auth/refresh")
    assert renewed.status_code == 200
    assert renewed.json()["user"]["username"] == "builder"


@profile_api
async def test_a_login_of_somebody_else_is_refused(school: School) -> None:
    bob = await school.person("bob")
    await school.person("anna")

    response = await change_login(school, bob, "ANNA")

    assert response.status_code == 409
    assert response.json()["data"] == {"code": "username_taken"}
    assert (await sign_in(school.client, "bob")).status_code == 200


@profile_api
async def test_the_own_login_again_is_no_conflict(school: School) -> None:
    bob = await school.person("bob")

    assert (await change_login(school, bob, "Bob")).status_code == 200


@profile_api
@pytest.mark.parametrize("username", ["ab", "x" * 33, "боб", "bob builder"])
async def test_the_login_follows_the_rules_of_registration(school: School, username: str) -> None:
    bob = await school.person("bob")

    assert (await change_login(school, bob, username)).status_code == 422


# --- The email ---


@profile_api
async def test_the_email_is_kept_and_can_be_changed(school: School) -> None:
    bob = await school.person("bob")
    assert (await profile(school, bob))["email"] is None

    for email in ("mother@example.com", "father@example.com"):
        response = await change_email(school, bob, email)
        assert response.status_code == 200, response.text
        assert response.json()["email"] == email
        assert (await profile(school, bob))["email"] == email


@profile_api
async def test_brothers_may_have_one_email(school: School) -> None:
    for name in ("bob", "dan"):
        student = await school.person(name)
        assert (await change_email(school, student, "mother@example.com")).status_code == 200


@profile_api
@pytest.mark.parametrize("email", ["", "mother", "mother@example", "a b@example.com", "x" * 250 + "@a.bc"])
async def test_an_email_must_look_like_one(school: School, email: str) -> None:
    bob = await school.person("bob")

    assert (await change_email(school, bob, email)).status_code == 422


# --- The current password guards both ---


@profile_api
@pytest.mark.parametrize(("url", "field"), [(LOGIN, "username"), (EMAIL, "email")])
async def test_a_wrong_password_changes_nothing_and_guessing_is_locked(
    school: School, url: str, field: str
) -> None:
    bob = await school.person("bob")
    before = await profile(school, bob)
    value = "builder" if field == "username" else "mother@example.com"
    for _ in range(LOGIN_MAX_FAILURES):
        wrong = await put(school, bob, url, {"current_password": "not-my-password", field: value})
        assert wrong.status_code == 400
        assert wrong.json()["data"] == {"code": "wrong_password"}

    locked = await put(school, bob, url, {"current_password": PASSWORD, field: value})

    assert locked.status_code == 429
    assert await profile(school, bob) == before


@profile_api
@pytest.mark.parametrize(
    ("method", "url", "body"),
    [
        ("PATCH", PROFILE, ABOUT),
        ("PUT", LOGIN, {"current_password": PASSWORD, "username": "builder"}),
        ("PUT", EMAIL, {"current_password": PASSWORD, "email": "mother@example.com"}),
    ],
)
async def test_only_an_active_signed_in_user_changes_the_profile(
    school: School, method: str, url: str, body: dict[str, Any]
) -> None:
    bob = await school.person("bob")
    assert (await school.client.request(method, url, json=body)).status_code == 401
    await school.change(bob, is_active=False)

    disabled = await school.client.request(method, url, json=body, headers=school.headers(bob))

    assert disabled.status_code == 401
