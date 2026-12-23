"""Old lessons keep the students the group had then; only a planned lesson that has not ended follows the group."""

from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, text

from tests.panel import FUTURE, PAST, School, World, school, when, world  # noqa: F401  (the fixtures)

ROOT = Path(__file__).resolve().parents[1]


async def members(school: School, who: Any, lesson: dict[str, Any]) -> list[str]:
    """The usernames the lesson shows to ``who``."""
    both = await school.calendar(who) + await school.future_calendar(who)
    return [p["username"] for x in both if x["id"] == lesson["id"] for p in x["participants"]]


async def regroup(school: School, world: World, usernames: list[Any]) -> None:
    response = await school.patch(
        world.admin, f"/api/groups/{world.alpha['id']}", {"member_ids": [u.id for u in usernames]}
    )
    assert response.status_code == 200, response.text


async def test_a_lesson_that_ended_unmarked_keeps_its_students_when_the_group_changes(
    world: World, school: School
) -> None:
    eve = await school.person("eve")
    ended = await school.lesson(world.admin, world.alpha["id"], when(PAST), teacher_id=world.olga.id)
    ahead = await school.lesson(world.anna, world.alpha["id"], when(FUTURE))

    await regroup(school, world, [world.cat, eve])

    assert await members(school, world.olga, ended) == ["bob", "cat"]  # a student who left is still there
    assert await members(school, world.admin, ended) == ["bob", "cat"]  # a student who joined is not
    assert await members(school, world.anna, ahead) == ["cat", "eve"]  # a lesson ahead follows the group


async def test_a_cancelled_lesson_keeps_its_students_when_the_group_changes(
    world: World, school: School
) -> None:
    eve = await school.person("eve")
    lesson = await school.lesson(world.admin, world.alpha["id"], when(FUTURE), teacher_id=world.olga.id)
    following = await school.lessons(
        world.admin,
        world.alpha["id"],
        when(FUTURE, 1),
        teacher_id=world.olga.id,
        repeat={
            "weekdays": [1],
            "until": "2040-03-13",
            "timezone": "UTC",
        },
    )
    await school.cancel(world.olga, lesson)
    await school.cancel(world.olga, following[0], "following")

    await regroup(school, world, [world.cat, eve])

    assert await members(school, world.olga, lesson) == ["bob", "cat"]
    assert [await members(school, world.olga, x) for x in following] == [["bob", "cat"]] * len(following)


async def test_conducting_late_records_the_students_of_that_time(world: World, school: School) -> None:
    eve = await school.person("eve")
    ended = await school.lesson(world.anna, world.alpha["id"], when(PAST))
    await regroup(school, world, [world.cat, eve])

    conducted = await school.conduct(world.anna, ended)

    assert [p["username"] for p in conducted["participants"]] == ["bob", "cat"]


async def test_a_group_that_was_empty_stays_empty_for_its_old_lessons(world: World, school: School) -> None:
    gamma = await school.group(world.admin, "Gamma", world.anna)
    ended = await school.lesson(world.anna, gamma["id"], when(PAST))
    ahead = await school.lesson(world.anna, gamma["id"], when(FUTURE))
    response = await school.patch(world.admin, f"/api/groups/{gamma['id']}", {"member_ids": [world.dan.id]})
    assert response.status_code == 200

    assert await members(school, world.anna, ended) == []
    assert await members(school, world.anna, ahead) == ["dan"]
    assert [p["username"] for p in (await school.conduct(world.anna, ended))["participants"]] == []


async def test_a_lesson_that_ended_still_busies_the_student_who_left(world: World, school: School) -> None:
    ended = await school.lesson(world.anna, world.alpha["id"], when(PAST, 0, 10))
    await regroup(school, world, [world.cat])
    shared = await school.group(world.admin, "Shared", world.olga, [world.bob])

    clash = await school.lessons(world.olga, shared["id"], when(PAST, 0, 10, 30), expect=409)

    assert ended["id"]
    assert [c["person"]["username"] for c in clash["data"]["conflicts"]] == ["bob"]


async def test_a_lesson_moved_back_to_the_future_follows_the_group_again(
    world: World, school: School
) -> None:
    eve = await school.person("eve")
    lesson = await school.lesson(world.anna, world.alpha["id"], when(PAST))
    await regroup(school, world, [world.cat, eve])
    assert await members(school, world.anna, lesson) == ["bob", "cat"]
    busy = await school.group(world.admin, "Busy", world.olga, [eve])
    await school.lesson(world.olga, busy["id"], when(FUTURE, 3, 10))

    clash = await school.patch(
        world.anna,
        f"/api/lessons/{lesson['id']}",
        {
            "starts_at": when(FUTURE, 3, 10).isoformat(),
            "ends_at": when(FUTURE, 3, 11).isoformat(),
        },
    )
    free = await school.patch(
        world.anna,
        f"/api/lessons/{lesson['id']}",
        {
            "starts_at": when(FUTURE, 4, 10).isoformat(),
            "ends_at": when(FUTURE, 4, 11).isoformat(),
        },
    )

    assert clash.status_code == 409  # the check uses the current members: eve is busy then
    assert [c["person"]["username"] for c in clash.json()["data"]["conflicts"]] == ["eve"]
    assert free.status_code == 200
    assert [p["username"] for p in free.json()["participants"]] == ["cat", "eve"]


async def test_a_lesson_going_on_now_follows_the_group(world: World, school: School) -> None:
    eve = await school.person("eve")
    now = datetime.now(UTC).replace(microsecond=0)
    started = await school.lesson(world.anna, world.alpha["id"], now - timedelta(minutes=10), minutes=60)

    await regroup(school, world, [world.cat, eve])

    assert [
        p["username"]
        for p in (
            await school.client.get(
                "/api/lessons",
                params={
                    "from": (now - timedelta(days=1)).isoformat(),
                    "to": (now + timedelta(days=1)).isoformat(),
                },
                headers=school.headers(world.anna),
            )
        ).json()[0]["participants"]
    ] == ["cat", "eve"]
    assert started["id"]


def test_the_migration_fixes_the_members_of_old_lessons(tmp_path: Path) -> None:
    db = tmp_path / "members.db"
    config = Config(str(ROOT / "alembic.ini"))
    config.set_main_option("script_location", str(ROOT / "migrations"))
    config.set_main_option("sqlalchemy.url", f"sqlite+aiosqlite:///{db.as_posix()}")
    command.upgrade(config, "c52d8f3a7b14")
    engine = create_engine(f"sqlite:///{db.as_posix()}")
    try:
        with engine.begin() as c:
            for i, name in enumerate(("anna", "bob", "cat"), start=1):
                c.execute(
                    text(
                        "INSERT INTO users (id, username, password_hash, mc_nick, is_active, public_id, role) "
                        "VALUES (:i, :u, 'x', :n, 1, :p, 'student')"
                    ),
                    {"i": i, "u": name, "n": name.capitalize(), "p": f"{i:032d}"},
                )
            c.execute(text("INSERT INTO groups (id, name, teacher_id) VALUES (1, 'G', 1)"))
            c.execute(text("INSERT INTO group_members (group_id, student_id) VALUES (1, 2), (1, 3)"))
            lessons = [
                (1, "conducted", "2021-03-01 10:00:00.000000"),
                (2, "cancelled", "2040-03-01 10:00:00.000000"),
                (3, "planned", "2021-03-08 10:00:00.000000"),
                (4, "planned", "2040-03-08 10:00:00.000000"),
            ]
            for lesson_id, status, start in lessons:
                c.execute(
                    text(
                        "INSERT INTO lessons (id, group_id, teacher_id, starts_at, ends_at, status, feedback) "
                        "VALUES (:i, 1, 1, :s, :s, :st, '')"
                    ),
                    {"i": lesson_id, "s": start, "st": status},
                )
            c.execute(
                text(
                    "INSERT INTO lesson_participants (lesson_id, student_id, feedback) VALUES (1, 2, 'kept')"
                )
            )

        command.upgrade(config, "head")

        with engine.connect() as c:
            fixed = dict(c.execute(text("SELECT id, participants_fixed FROM lessons")).all())
            kinds = dict(c.execute(text("SELECT id, kind FROM lessons")).all())
            rows = sorted(
                c.execute(text("SELECT lesson_id, student_id, feedback FROM lesson_participants")).all()
            )
    finally:
        engine.dispose()
    assert {k: bool(v) for k, v in fixed.items()} == {1: True, 2: True, 3: True, 4: False}
    assert kinds == {1: "group", 2: "group", 3: "group", 4: None}
    assert rows == [(1, 2, "kept"), (2, 2, ""), (2, 3, ""), (3, 2, ""), (3, 3, "")]
