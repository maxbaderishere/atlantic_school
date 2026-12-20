"""The schedule lock: every write that the checks of people and lessons depend on takes it first and then sees fresh rows."""

import importlib
import re
from collections.abc import Awaitable, Callable, Iterator
from types import SimpleNamespace
from typing import Any

import pytest
from sqlalchemy import event
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker

from app.core.exceptions import AdminRoleError, ForbiddenError, WrongRoleError
from app.modules.people.schemas import PersonUpdate
from app.modules.people.service import PeopleService
from app.modules.schedule.schemas import GroupCreate
from app.modules.schedule.service import GroupService
from app.modules.users.roles import Actor
from app.modules.users.service import UserService
from tests.panel import FUTURE, PAST, School, World, school, when, world  # noqa: F401  (the fixtures)

SCHEDULE_TABLES = re.compile(r"\b(groups|group_members|lessons|lesson_participants)\b")


class FakeSession:
    """A session that only records what it is told to execute, on a database of the given kind."""

    def __init__(self, dialect: str) -> None:
        self.dialect = dialect
        self.executed: list[str] = []

    def get_bind(self) -> Any:
        return SimpleNamespace(dialect=SimpleNamespace(name=self.dialect))

    async def execute(self, statement: Any, *args: Any, **kwargs: Any) -> None:
        self.executed.append(str(statement))


async def test_the_lock_is_a_postgres_advisory_lock_for_the_transaction_and_nothing_elsewhere() -> None:
    lock = importlib.import_module("app.modules.schedule.lock").ScheduleLock
    postgres, sqlite = FakeSession("postgresql"), FakeSession("sqlite")

    await lock.acquire(postgres)
    await lock.acquire(postgres)
    await lock.acquire(sqlite)

    assert len(postgres.executed) == 2
    assert all("pg_advisory_xact_lock" in sql for sql in postgres.executed)
    assert postgres.executed[0] == postgres.executed[1]
    assert sqlite.executed == []


@pytest.fixture
def journal(engine: AsyncEngine, monkeypatch: pytest.MonkeyPatch) -> Iterator[list[str]]:
    """The SQL of the engine and the moments the schedule lock is taken, in order (``"<lock>"``)."""
    events: list[str] = []
    lock = importlib.import_module("app.modules.schedule.lock").ScheduleLock

    async def acquire(session: Any) -> None:
        events.append("<lock>")

    monkeypatch.setattr(lock, "acquire", staticmethod(acquire))

    def record(conn: Any, cursor: Any, statement: str, *rest: Any) -> None:
        events.append(statement)

    event.listen(engine.sync_engine, "before_cursor_execute", record)
    yield events
    event.remove(engine.sync_engine, "before_cursor_execute", record)


def assert_locked_before_the_schedule_is_read(events: list[str]) -> None:
    assert "<lock>" in events, "the lock was not taken"
    before = events[: events.index("<lock>")]
    assert not [
        sql
        for sql in before
        if SCHEDULE_TABLES.search(sql) or sql.lstrip().upper().startswith(("UPDATE", "INSERT"))
    ]


async def test_a_role_change_on_the_site_takes_the_lock_first(
    world: World, school: School, journal: list[str]
) -> None:
    journal.clear()

    response = await school.patch(world.admin, f"/api/people/{world.olga.id}", {"role": "student"})

    assert response.status_code == 409  # she teaches Beta: the groups were read
    assert_locked_before_the_schedule_is_read(journal)


async def test_a_role_change_from_the_command_line_takes_the_lock_first(
    world: World, school: School, journal: list[str]
) -> None:
    journal.clear()

    with pytest.raises(Exception, match="role is in use"):
        await PeopleService(school.session).set_role_by_username("olga", "student")

    assert_locked_before_the_schedule_is_read(journal)


@pytest.mark.parametrize(
    "what", ["group create", "group change", "group delete", "lesson create", "lesson move", "conduct"]
)
async def test_every_schedule_write_takes_the_lock_first(
    world: World, school: School, journal: list[str], what: str
) -> None:
    admin = world.admin
    lesson = await school.lesson(world.anna, world.alpha["id"], when(PAST, 0, 10))
    planned = await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 0, 10))
    requests: dict[str, Callable[[], Awaitable[Any]]] = {
        "group create": lambda: school.post(
            admin, "/api/groups", {"name": "New", "teacher_id": world.olga.id, "member_ids": [world.dan.id]}
        ),
        "group change": lambda: school.patch(
            admin, f"/api/groups/{world.beta['id']}", {"member_ids": [world.dan.id, world.cat.id]}
        ),
        "group delete": lambda: school.client.delete(
            f"/api/groups/{world.beta['id']}", headers=school.headers(admin)
        ),
        "lesson create": lambda: school.post(
            world.anna,
            "/api/lessons",
            {
                "group_id": world.alpha["id"],
                "starts_at": when(FUTURE, 5).isoformat(),
                "ends_at": when(FUTURE, 5, 11).isoformat(),
            },
        ),
        "lesson move": lambda: school.patch(
            world.anna,
            f"/api/lessons/{planned['id']}",
            {
                "starts_at": when(FUTURE, 6).isoformat(),
                "ends_at": when(FUTURE, 6, 11).isoformat(),
            },
        ),
        "conduct": lambda: school.post(world.anna, f"/api/lessons/{lesson['id']}/conduct"),
    }
    journal.clear()

    response = await requests[what]()

    assert response.status_code in {200, 201, 204}, response.text
    assert_locked_before_the_schedule_is_read(journal)


# --- After the lock the checks see what others committed meanwhile ---


async def test_a_person_who_became_a_teacher_meanwhile_cannot_join_a_group_as_a_student(
    world: World,
    school: School,
    sessions: async_sessionmaker[AsyncSession],
) -> None:
    async with sessions() as mine:
        await UserService(mine).get(world.dan.id)  # this request has already loaded him as a student
        await school.change(world.dan, role="teacher")  # ... then another request made him a teacher

        with pytest.raises(WrongRoleError):
            await GroupService(mine).create(
                Actor(world.admin.id, "admin"),
                GroupCreate(name="New", teacher_id=world.anna.id, member_ids=[world.dan.id]),
            )


async def test_a_person_who_became_an_admin_meanwhile_is_not_made_a_teacher_by_the_site(
    world: World,
    school: School,
    sessions: async_sessionmaker[AsyncSession],
) -> None:
    async with sessions() as mine:
        await UserService(mine).get(world.dan.id)
        await school.change(world.dan, role="admin")  # from the command line

        with pytest.raises(AdminRoleError):
            await PeopleService(mine).update(
                Actor(world.admin.id, "admin"), world.dan.id, PersonUpdate(role="teacher")
            )


async def test_an_admin_dismissed_meanwhile_cannot_finish_a_lesson_he_began(
    world: World,
    school: School,
    sessions: async_sessionmaker[AsyncSession],
) -> None:
    schemas = importlib.import_module("app.modules.schedule.lesson_schemas")
    service = importlib.import_module("app.modules.schedule.lesson_service").LessonService
    body = schemas.LessonCreate(
        group_id=world.alpha["id"],
        starts_at=when(FUTURE),
        ends_at=when(FUTURE, 0, 11),
        teacher_id=world.olga.id,
    )
    async with sessions() as mine:
        actor = await UserService(mine).actor(world.admin.id)  # the request began as an admin
        assert actor is not None and actor.role == "admin"
        await school.change(world.admin, role="student")  # ... and he was dismissed before the lock was taken

        with pytest.raises(ForbiddenError):
            await service(mine).create(actor, body)


@pytest.mark.parametrize("what", ["cancel", "cancel following", "feedback", "delete"])
async def test_cancel_feedback_and_delete_take_the_lock_before_reading_the_lesson(
    world: World,
    school: School,
    journal: list[str],
    what: str,
) -> None:
    lesson = await school.lesson(world.anna, world.alpha["id"], when(PAST, 0, 10))
    planned = await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 0, 10))
    await school.conduct(world.anna, lesson)
    requests: dict[str, Callable[[], Awaitable[Any]]] = {
        "cancel": lambda: school.post(world.anna, f"/api/lessons/{planned['id']}/cancel", {"scope": "one"}),
        "cancel following": lambda: school.post(
            world.anna, f"/api/lessons/{planned['id']}/cancel", {"scope": "following"}
        ),
        "feedback": lambda: school.client.put(
            f"/api/lessons/{lesson['id']}/feedback",
            json={"feedback": "x", "participants": []},
            headers=school.headers(world.anna),
        ),
        "delete": lambda: school.client.delete(
            f"/api/lessons/{planned['id']}", headers=school.headers(world.admin)
        ),
    }
    journal.clear()

    response = await requests[what]()

    assert response.status_code in {200, 204}, response.text
    assert_locked_before_the_schedule_is_read(journal)


async def test_a_teacher_dismissed_meanwhile_cannot_cancel(
    world: World,
    school: School,
    sessions: async_sessionmaker[AsyncSession],
) -> None:
    planned = await school.lesson(world.anna, world.alpha["id"], when(FUTURE, 0, 10))
    service = importlib.import_module("app.modules.schedule.lesson_service").LessonService
    schemas = importlib.import_module("app.modules.schedule.lesson_schemas")
    async with sessions() as mine:
        actor = await UserService(mine).actor(world.anna.id)
        assert actor is not None
        await school.change(world.anna, role="student")

        with pytest.raises(ForbiddenError):
            await service(mine).cancel(actor, planned["id"], schemas.CancelBody(scope="one"))
