"""Rules the audit found missing: who moves an ended lesson, who may teach after a move, lessons that clash in a group."""

import pytest

from tests.panel import FUTURE, PAST, School, World, school, when, world  # noqa: F401  (the fixtures)

XFAIL = pytest.mark.xfail(strict=True, reason="audit rules 2-4")


def _move(day: int, hour: int = 10) -> dict[str, str]:
    base = FUTURE if day >= 0 else PAST
    return {"starts_at": when(base, abs(day), hour).isoformat(), "ends_at": when(base, abs(day), hour + 1).isoformat()}


# --- 2: an ended lesson is moved only by the teacher of its group or an admin ---

@XFAIL
async def test_the_substitute_of_a_lesson_that_ended_cannot_move_it(world: World, school: School) -> None:
    ended = await school.lesson(world.admin, world.alpha["id"], when(PAST), teacher_id=world.olga.id)
    url = f"/api/lessons/{ended['id']}"

    by_substitute = await school.patch(world.olga, url, _move(3))
    by_group_teacher = await school.patch(world.anna, url, _move(3))

    assert (by_substitute.status_code, by_substitute.json()["data"]) == (403, {"code": "forbidden"})
    assert by_group_teacher.status_code == 404   # not hers: ownership first


@XFAIL
async def test_the_group_teacher_and_the_admin_may_still_move_an_ended_lesson(world: World, school: School) -> None:
    mine = await school.lesson(world.anna, world.alpha["id"], when(PAST))
    other = await school.lesson(world.anna, world.alpha["id"], when(PAST, 7))
    substituted = await school.lesson(world.admin, world.alpha["id"], when(PAST, 14), teacher_id=world.olga.id)

    by_teacher = await school.patch(world.anna, f"/api/lessons/{mine['id']}", _move(3))
    by_admin = await school.patch(world.admin, f"/api/lessons/{other['id']}", _move(4))
    refused = await school.patch(world.olga, f"/api/lessons/{substituted['id']}", _move(5))

    assert by_teacher.status_code == by_admin.status_code == 200
    assert refused.status_code == 403   # the rule must be what keeps the others out, not a general failure


async def test_a_substitute_still_moves_an_own_lesson_that_has_not_ended_and_closes_an_ended_one(
    world: World, school: School,
) -> None:
    ahead = await school.lesson(world.admin, world.alpha["id"], when(FUTURE), teacher_id=world.olga.id)
    ended = await school.lesson(world.admin, world.alpha["id"], when(PAST), teacher_id=world.olga.id)
    cancelled = await school.lesson(world.admin, world.alpha["id"], when(PAST, 7), teacher_id=world.olga.id)
    moved = await school.patch(world.olga, f"/api/lessons/{ahead['id']}", _move(3))
    await school.cancel(world.olga, cancelled)
    await school.conduct(world.olga, ended)
    feedback = await school.client.put(
        f"/api/lessons/{ended['id']}/feedback", json={"feedback": "ok", "participants": []}, headers=school.headers(world.olga),
    )

    assert moved.status_code == 200
    assert feedback.status_code == 200


# --- 3: after a move that ends in the future the teacher must be able to teach ---

@XFAIL
async def test_a_move_that_ends_ahead_needs_an_active_teacher(world: World, school: School) -> None:
    lesson = await school.lesson(world.anna, world.alpha["id"], when(FUTURE))
    url = f"/api/lessons/{lesson['id']}"
    await school.change(world.anna, is_active=False)

    refused = await school.patch(world.admin, url, _move(3))
    with_substitute = await school.patch(world.admin, url, _move(3) | {"teacher_id": world.olga.id})

    assert (refused.status_code, refused.json()["data"]) == (404, {"code": "person_not_found"})
    assert with_substitute.status_code == 200
    assert with_substitute.json()["teacher"]["id"] == world.olga.id


@XFAIL
async def test_a_move_that_ends_ahead_refuses_a_teacher_who_became_a_student(world: World, school: School) -> None:
    lesson = await school.lesson(world.anna, world.alpha["id"], when(FUTURE))
    await school.change(world.anna, role="student")

    refused = await school.patch(world.admin, f"/api/lessons/{lesson['id']}", _move(3))

    assert (refused.status_code, refused.json()["data"]) == (409, {"code": "wrong_role"})


async def test_a_move_into_the_past_does_not_need_an_active_teacher(world: World, school: School) -> None:
    lesson = await school.lesson(world.anna, world.alpha["id"], when(FUTURE))
    await school.change(world.anna, is_active=False)

    response = await school.patch(world.admin, f"/api/lessons/{lesson['id']}", _move(-3))

    assert response.status_code == 200


# --- 4: the planned lessons of a group must not clash with each other when students join ---

async def _empty_group_with_clashing_lessons(world: World, school: School) -> dict:
    gamma = await school.group(world.admin, "Gamma", world.anna)
    await school.lesson(world.anna, gamma["id"], when(FUTURE, 0, 10))
    await school.lesson(world.admin, gamma["id"], when(FUTURE, 0, 10, 30), teacher_id=world.olga.id)
    return gamma


@XFAIL
async def test_a_student_cannot_join_a_group_whose_planned_lessons_clash(world: World, school: School) -> None:
    gamma = await _empty_group_with_clashing_lessons(world, school)

    response = await school.patch(world.admin, f"/api/groups/{gamma['id']}", {"member_ids": [world.dan.id]})

    assert response.status_code == 409
    data = response.json()["data"]
    assert data["code"] == "schedule_conflict"
    assert {(c["who"], c["person"]["username"]) for c in data["conflicts"]} == {("student", "dan")}
    assert {c["starts_at"] for c in data["conflicts"]} <= {"2040-03-05T10:00:00Z", "2040-03-05T10:30:00Z"}
    assert data["conflicts"]
    groups = await school.client.get("/api/groups", headers=school.headers(world.admin))
    assert [m["username"] for g in groups.json() if g["id"] == gamma["id"] for m in g["members"]] == []


async def test_clashing_lessons_are_allowed_in_an_empty_group_and_students_join_when_they_do_not_clash(
    world: World, school: School,
) -> None:
    gamma = await school.group(world.admin, "Gamma", world.anna)
    await school.lesson(world.anna, gamma["id"], when(FUTURE, 0, 10))
    await school.lesson(world.admin, gamma["id"], when(FUTURE, 0, 10, 30), teacher_id=world.olga.id)  # allowed
    calm = await school.group(world.admin, "Calm", world.anna)
    await school.lesson(world.anna, calm["id"], when(FUTURE, 1, 10))
    await school.lesson(world.admin, calm["id"], when(FUTURE, 1, 11), teacher_id=world.olga.id)    # back to back

    response = await school.patch(world.admin, f"/api/groups/{calm['id']}", {"member_ids": [world.dan.id]})

    assert response.status_code == 200
