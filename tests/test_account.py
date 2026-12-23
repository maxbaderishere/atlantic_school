"""The personal account: who I am, changing my own password, and the lessons I have as a student."""

from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from httpx import AsyncClient, Response
from sqlalchemy import update

from app.modules.auth.router import REFRESH_COOKIE
from app.modules.schedule.models import LessonModel, LessonParticipantModel
from app.modules.users.models import UserModel
from tests.conftest import LOGIN_MAX_FAILURES
from tests.panel import FUTURE, PASSWORD, PAST, School, World, school, when, world  # noqa: F401  (the fixtures)

NEW_PASSWORD = "brand-new-password"


async def login(client: AsyncClient, username: str, password: str = PASSWORD) -> Response:
    return await client.post("/api/auth/login", data={"username": username, "password": password})


async def change_password(school: School, who: UserModel, current: str, new: str) -> Response:
    body = {"current_password": current, "new_password": new}
    return await school.post(who, "/api/auth/password", body)


async def my_lessons(
    school: School, who: UserModel, start: datetime = FUTURE, days: int = 30
) -> list[dict[str, Any]]:
    """The lessons ``who`` sees in the account in the days from ``start``."""
    params = {"from": start.isoformat(), "to": (start + timedelta(days=days)).isoformat()}
    response = await school.client.get("/api/my/lessons", params=params, headers=school.headers(who))
    assert response.status_code == 200, response.text
    return response.json()


# --- Who I am ---


async def test_the_profile_has_the_name_the_admin_gave(school: School) -> None:
    bob = await school.person("bob", name="Боб Строитель")

    response = await school.client.get("/api/auth/me", headers=school.headers(bob))

    assert response.json() == {
        "id": str(bob.id),
        "username": "bob",
        "mc_nick": "Bob",
        "role": "student",
        "name": "Боб Строитель",
    }


async def test_avatar_belongs_to_the_account_across_logins(school: School) -> None:
    bob = await school.person("bob")
    anna = await school.person("anna")
    response = await school.client.put(
        "/api/auth/avatar", json={"avatar": "fox"}, headers=school.headers(bob)
    )
    assert response.status_code == 200
    assert response.json() == {"avatar": "fox"}
    assert (await school.client.get("/api/auth/me", headers=school.headers(bob))).json()["avatar"] == "fox"
    assert (await school.client.get("/api/auth/me", headers=school.headers(anna))).json().get(
        "avatar"
    ) is None
    assert (await login(school.client, "bob")).json()["user"]["avatar"] == "fox"
    assert (await school.client.post("/api/auth/refresh")).json()["user"]["avatar"] == "fox"


async def test_avatar_is_a_school_icon_for_the_current_active_user_only(school: School) -> None:
    bob = await school.person("bob")
    url = "/api/auth/avatar"
    assert (await school.client.put(url, json={"avatar": "fox"})).status_code == 401
    for body in ({"avatar": "https://invalid.test/photo"}, {"avatar": "panda", "user_id": 2}):
        assert (await school.client.put(url, json=body, headers=school.headers(bob))).status_code == 422
    await school.change(bob, is_active=False)
    assert (
        await school.client.put(url, json={"avatar": "bee"}, headers=school.headers(bob))
    ).status_code == 401


# --- My password ---


async def test_the_new_password_works_and_the_old_one_does_not(school: School) -> None:
    bob = await school.person("bob")

    assert (await change_password(school, bob, PASSWORD, NEW_PASSWORD)).status_code == 200

    assert (await login(school.client, "bob")).status_code == 401
    assert (await login(school.client, "bob", NEW_PASSWORD)).status_code == 200


async def test_a_new_password_ends_the_other_sign_ins_but_keeps_this_one(school: School) -> None:
    bob = await school.person("bob")
    other_device = (await login(school.client, "bob")).cookies[REFRESH_COOKIE]
    await login(school.client, "bob")

    changed = await change_password(school, bob, PASSWORD, NEW_PASSWORD)

    assert changed.headers["Cache-Control"] == "no-store"
    assert (await school.client.post("/api/auth/refresh")).status_code == 200  # with the cookie of the answer
    school.client.cookies.clear()
    school.client.cookies.set(REFRESH_COOKIE, other_device, path="/api/auth")
    assert (await school.client.post("/api/auth/refresh")).status_code == 401


async def test_a_wrong_current_password_changes_nothing(school: School) -> None:
    bob = await school.person("bob")

    response = await change_password(school, bob, "not-my-password", NEW_PASSWORD)

    # not 401: the page would take it for an expired token and send the request again
    assert response.status_code == 400
    assert response.json()["data"] == {"code": "wrong_password"}
    assert REFRESH_COOKIE not in response.cookies
    assert (await login(school.client, "bob")).status_code == 200


async def test_guessing_the_current_password_is_locked_like_the_sign_in(school: School) -> None:
    bob = await school.person("bob")
    for _ in range(LOGIN_MAX_FAILURES):
        assert (await change_password(school, bob, "not-my-password", NEW_PASSWORD)).status_code == 400

    response = await change_password(school, bob, PASSWORD, NEW_PASSWORD)

    assert response.status_code == 429
    assert response.json()["data"] == {"code": "too_many_attempts"}


@pytest.mark.parametrize("password", ["short", "x" * 129])
async def test_the_new_password_follows_the_rules_of_registration(school: School, password: str) -> None:
    bob = await school.person("bob")

    response = await change_password(school, bob, PASSWORD, password)

    assert response.status_code == 422
    assert [error["loc"] for error in response.json()["data"]["errors"]] == [["body", "new_password"]]


async def test_changing_the_password_needs_a_sign_in(school: School) -> None:
    body = {"current_password": PASSWORD, "new_password": NEW_PASSWORD}

    assert (await school.client.post("/api/auth/password", json=body)).status_code == 401


async def test_a_disabled_user_cannot_change_the_password(school: School) -> None:
    bob = await school.person("bob")
    await school.change(bob, is_active=False)

    assert (await change_password(school, bob, PASSWORD, NEW_PASSWORD)).status_code == 401


# --- My lessons ---


async def test_a_student_sees_the_lessons_of_the_group_and_nothing_private(
    world: World, school: School
) -> None:
    second = await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 2))
    first = await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 1))
    await school.lesson(world.olga, world.beta["id"], when(FUTURE, 1))

    lessons = await my_lessons(school, world.bob)

    assert [lesson["id"] for lesson in lessons] == [first["id"], second["id"]]
    # no classmates, no logins, no feedback: only the teacher and the admin read it
    assert lessons[0] == {
        "id": first["id"],
        "group": "Alpha",
        "teacher": {"name": None, "mc_nick": "Annie"},
        "starts_at": first["starts_at"],
        "ends_at": first["ends_at"],
        "status": "planned",
    }


async def test_a_cancelled_lesson_stays_in_the_list_as_cancelled(world: World, school: School) -> None:
    lesson = await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 1))
    await school.cancel(world.anna, lesson)

    assert [(x["id"], x["status"]) for x in await my_lessons(school, world.bob)] == [
        (lesson["id"], "cancelled")
    ]


async def test_lessons_follow_the_student_who_changes_the_group(world: World, school: School) -> None:
    cancelled = await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 1))
    await school.cancel(world.anna, cancelled)
    ahead = await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 2))
    members = {"member_ids": [world.cat.id, world.dan.id]}
    assert (await school.patch(world.admin, f"/api/groups/{world.alpha['id']}", members)).status_code == 200

    # bob left: the lesson ahead is not his any more, the one cancelled while he was there is
    assert [x["id"] for x in await my_lessons(school, world.bob)] == [cancelled["id"]]
    # dan came: only what is ahead
    assert [x["id"] for x in await my_lessons(school, world.dan)] == [ahead["id"]]


async def test_a_lesson_that_is_going_on_is_in_the_list(world: World, school: School) -> None:
    now = datetime.now(UTC)
    lesson = await school.lesson(world.anna, world.alpha["id"], now - timedelta(minutes=10))

    assert [x["id"] for x in await my_lessons(school, world.bob, start=now)] == [lesson["id"]]


async def test_a_teacher_has_no_lessons_as_a_student(world: World, school: School) -> None:
    await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 1))

    assert await my_lessons(school, world.anna) == []


async def test_my_lessons_need_a_sign_in_and_a_sane_range(world: World, school: School) -> None:
    day = {"from": FUTURE.isoformat(), "to": (FUTURE + timedelta(days=1)).isoformat()}
    too_wide = day | {"to": (FUTURE + timedelta(days=101)).isoformat()}
    url, headers = "/api/my/lessons", school.headers(world.bob)

    assert (await school.client.get(url, params=day)).status_code == 401
    assert (await school.client.get(url, params=too_wide, headers=headers)).status_code == 422
    # the student is the one who asks: nobody else can be named
    other = day | {"student_id": str(world.cat.id)}
    assert (await school.client.get(url, params=other, headers=headers)).status_code == 422


async def test_a_disabled_student_gets_401(world: World, school: School) -> None:
    await school.change(world.bob, is_active=False)
    day = {"from": FUTURE.isoformat(), "to": (FUTURE + timedelta(days=1)).isoformat()}

    response = await school.client.get("/api/my/lessons", params=day, headers=school.headers(world.bob))

    assert response.status_code == 401


# --- The teacher's feedback ---


async def conducted_lesson(world: World, school: School) -> dict[str, Any]:
    """A lesson of Alpha (bob, cat) long ago that Anna marked conducted."""
    lesson = await school.lesson(world.anna, world.alpha["id"], when(PAST))
    return await school.conduct(world.anna, lesson)


async def save_feedback(
    school: School, who: UserModel, lesson: dict[str, Any], feedback: str, about: dict[int, str]
) -> None:
    participants = [{"student_id": student, "feedback": text} for student, text in about.items()]
    response = await school.client.put(
        f"/api/lessons/{lesson['id']}/feedback",
        json={"feedback": feedback, "participants": participants},
        headers=school.headers(who),
    )
    assert response.status_code == 200, response.text


async def write_old_feedback(school: School, lesson: dict[str, Any], student: UserModel) -> None:
    """Put feedback straight into the tables, as it lies there since before students could read it."""
    await school.session.execute(
        update(LessonModel).where(LessonModel.id == lesson["id"]).values(feedback="Old, for the staff")
    )
    await school.session.execute(
        update(LessonParticipantModel)
        .where(
            LessonParticipantModel.lesson_id == lesson["id"], LessonParticipantModel.student_id == student.id
        )
        .values(feedback="Old note about the student")
    )
    await school.session.commit()


async def feedback_seen(school: School, who: UserModel) -> list[tuple[str, str]]:
    """The general and the personal feedback of each past lesson in the account of ``who``."""
    return [(x["feedback"], x["my_feedback"]) for x in await my_lessons(school, who, start=PAST)]


@pytest.mark.xfail(strict=True, reason="A5")
async def test_a_student_reads_the_feedback_of_the_lesson_and_about_themselves(
    world: World, school: School
) -> None:
    lesson = await conducted_lesson(world, school)
    about = {world.bob.id: "Bob was quick", world.cat.id: "Cat asked good questions"}
    await save_feedback(school, world.anna, lesson, "We built a house", about)

    assert await feedback_seen(school, world.bob) == [("We built a house", "Bob was quick")]
    assert await feedback_seen(school, world.cat) == [("We built a house", "Cat asked good questions")]


@pytest.mark.xfail(strict=True, reason="A5")
async def test_the_feedback_about_a_classmate_never_reaches_a_student(world: World, school: School) -> None:
    lesson = await conducted_lesson(world, school)
    await save_feedback(school, world.anna, lesson, "", {world.cat.id: "Only for Cat"})

    seen = await my_lessons(school, world.bob, start=PAST)

    assert [(x["feedback"], x["my_feedback"]) for x in seen] == [("", "")]
    assert "Only for Cat" not in str(seen)


@pytest.mark.xfail(strict=True, reason="A5")
async def test_a_student_marked_absent_still_reads_the_feedback(world: World, school: School) -> None:
    lesson = await conducted_lesson(world, school)
    await save_feedback(school, world.anna, lesson, "Loops", {world.bob.id: "Watch the recording"})
    response = await school.client.put(
        f"/api/lessons/{lesson['id']}/attendance",
        json={"absent_ids": [world.bob.id]},
        headers=school.headers(world.anna),
    )
    assert response.status_code == 200, response.text

    assert await feedback_seen(school, world.bob) == [("Loops", "Watch the recording")]


@pytest.mark.xfail(strict=True, reason="A5")
async def test_feedback_written_before_students_could_read_it_stays_hidden(
    world: World, school: School
) -> None:
    lesson = await conducted_lesson(world, school)
    await write_old_feedback(school, lesson, world.bob)

    assert await feedback_seen(school, world.bob) == [("", "")]


@pytest.mark.xfail(strict=True, reason="A5")
async def test_old_feedback_opens_once_the_teacher_saves_it_again(world: World, school: School) -> None:
    lesson = await conducted_lesson(world, school)
    await write_old_feedback(school, lesson, world.bob)
    assert await feedback_seen(school, world.bob) == [("", "")]

    about = {world.bob.id: "Old note about the student"}
    await save_feedback(school, world.anna, lesson, "Old, for the staff", about)

    assert await feedback_seen(school, world.bob) == [("Old, for the staff", "Old note about the student")]


@pytest.mark.xfail(strict=True, reason="A5")
async def test_a_lesson_that_is_not_conducted_gives_no_feedback(world: World, school: School) -> None:
    lesson = await school.lesson(world.anna, world.alpha["id"], when(PAST))
    await write_old_feedback(school, lesson, world.bob)
    await school.session.execute(
        update(LessonModel).where(LessonModel.id == lesson["id"]).values(feedback_shared=True)
    )
    await school.session.commit()

    assert await feedback_seen(school, world.bob) == [("", "")]
