"""People: the admin lists them, names them and makes or unmakes teachers; the CLI is the only way to admin."""

from pathlib import Path

import pytest
from sqlalchemy import create_engine, text

from app.cli import main
from app.core.db.base import Base
from tests.panel import School, school  # noqa: F401  (the fixture)

PERSON_FIELDS = {"id", "name", "mc_nick", "username", "role", "is_active", "balance_tracked"}


async def test_the_admin_lists_people_sorted_by_name_or_nick_ignoring_case(school: School) -> None:
    admin = await school.person("boss", "admin", nick="Boss")
    await school.person("anna", name="zoya")
    await school.person("bob", nick="alex")
    await school.person("cat", nick="Mike")

    response = await school.client.get("/api/people", headers=school.headers(admin))

    assert response.status_code == 200
    assert [p["username"] for p in response.json()] == ["bob", "boss", "cat", "anna"]
    assert all(set(p) == PERSON_FIELDS for p in response.json())


async def test_people_can_be_filtered_by_role(school: School) -> None:
    admin = await school.person("boss", "admin")
    await school.person("anna", "teacher")
    await school.person("bob")

    response = await school.client.get(
        "/api/people", params={"role": "teacher"}, headers=school.headers(admin)
    )

    assert [p["username"] for p in response.json()] == ["anna"]


async def test_a_role_filter_that_is_not_a_role_is_refused(school: School) -> None:
    admin = await school.person("boss", "admin")

    response = await school.client.get("/api/people", params={"role": "king"}, headers=school.headers(admin))

    assert response.status_code == 422


async def test_the_answer_has_no_secrets(school: School) -> None:
    admin = await school.person("boss", "admin")

    response = await school.client.get("/api/people", headers=school.headers(admin))
    body = response.text

    assert response.status_code == 200
    assert "password" not in body
    assert "public_id" not in body
    assert str(admin.public_id) not in body


async def test_the_admin_sets_a_name_trimmed_and_clears_it_with_null(school: School) -> None:
    admin = await school.person("boss", "admin")
    anna = await school.person("anna", nick="Annie")
    url, headers = f"/api/people/{anna.id}", school.headers(admin)

    named = await school.client.patch(url, json={"name": "  Anna Smith "}, headers=headers)
    cleared = await school.client.patch(url, json={"name": None}, headers=headers)

    assert named.status_code == 200
    assert named.json() == {
        "id": anna.id,
        "name": "Anna Smith",
        "mc_nick": "Annie",
        "username": "anna",
        "role": "student",
        "is_active": True,
        "balance_tracked": False,
    }
    assert cleared.json()["name"] is None


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"name": ""},
        {"name": "   "},
        {"name": "x" * 65},
        {"role": "admin"},
        {"role": "principal"},
        {"name": "A", "nick": "Hacker"},
        {"is_active": False},
    ],
)
async def test_a_bad_change_is_refused(school: School, body: dict[str, object]) -> None:
    admin = await school.person("boss", "admin")
    anna = await school.person("anna")

    response = await school.client.patch(f"/api/people/{anna.id}", json=body, headers=school.headers(admin))

    assert response.status_code == 422


async def test_the_admin_makes_and_unmakes_a_teacher(school: School) -> None:
    admin = await school.person("boss", "admin")
    anna = await school.person("anna")
    url, headers = f"/api/people/{anna.id}", school.headers(admin)

    made = await school.client.patch(url, json={"role": "teacher"}, headers=headers)
    unmade = await school.client.patch(url, json={"role": "student"}, headers=headers)

    assert made.json()["role"] == "teacher"
    assert unmade.json()["role"] == "student"


async def test_a_name_and_a_role_change_together(school: School) -> None:
    admin = await school.person("boss", "admin")
    anna = await school.person("anna")

    response = await school.client.patch(
        f"/api/people/{anna.id}",
        json={"name": "Anna", "role": "teacher"},
        headers=school.headers(admin),
    )

    assert (response.json()["name"], response.json()["role"]) == ("Anna", "teacher")


async def test_an_unknown_person_is_404(school: School) -> None:
    admin = await school.person("boss", "admin")

    response = await school.client.patch("/api/people/999", json={"name": "X"}, headers=school.headers(admin))

    assert response.status_code == 404
    assert response.json()["data"] == {"code": "person_not_found"}


@pytest.mark.parametrize("own", [True, False])
async def test_the_role_of_an_admin_is_not_changed_by_the_site_even_the_own_one(
    school: School, own: bool
) -> None:
    admin = await school.person("boss", "admin")
    other = admin if own else await school.person("deputy", "admin")

    response = await school.client.patch(
        f"/api/people/{other.id}", json={"role": "teacher"}, headers=school.headers(admin)
    )

    assert response.status_code == 409
    assert response.json()["data"] == {"code": "admin_role"}


async def test_an_admin_may_get_a_name(school: School) -> None:
    admin = await school.person("boss", "admin")

    response = await school.client.patch(
        f"/api/people/{admin.id}", json={"name": "Boss"}, headers=school.headers(admin)
    )

    assert response.status_code == 200
    assert response.json()["role"] == "admin"


async def test_a_teacher_with_groups_cannot_be_made_a_student(school: School) -> None:
    admin = await school.person("boss", "admin")
    anna = await school.person("anna", "teacher")
    await school.group(admin, "Python 1", anna)
    await school.group(admin, "Python 2", anna)

    response = await school.client.patch(
        f"/api/people/{anna.id}", json={"role": "student"}, headers=school.headers(admin)
    )

    assert response.status_code == 409
    assert response.json()["data"]["code"] == "role_in_use"
    assert sorted(response.json()["data"]["groups"]) == ["Python 1", "Python 2"]
    assert response.json()["data"]["lessons"] == 0
    await school.session.refresh(anna)
    assert anna.role == "teacher"


async def test_a_teacher_whose_groups_are_gone_can_be_made_a_student(school: School) -> None:
    admin = await school.person("boss", "admin")
    anna = await school.person("anna", "teacher")
    group = await school.group(admin, "Python 1", anna)
    await school.client.delete(f"/api/groups/{group['id']}", headers=school.headers(admin))

    response = await school.client.patch(
        f"/api/people/{anna.id}", json={"role": "student"}, headers=school.headers(admin)
    )

    assert response.status_code == 200


async def test_a_student_in_a_group_cannot_be_made_a_teacher(school: School) -> None:
    admin = await school.person("boss", "admin")
    anna = await school.person("anna", "teacher")
    bob = await school.person("bob")
    await school.group(admin, "Python 1", anna, [bob])

    response = await school.client.patch(
        f"/api/people/{bob.id}", json={"role": "teacher"}, headers=school.headers(admin)
    )

    assert response.status_code == 409
    assert response.json()["data"] == {"code": "role_in_use", "groups": ["Python 1"], "lessons": 0}


async def test_the_same_role_again_is_not_blocked_or_logged_as_a_change(
    school: School,
    caplog: pytest.LogCaptureFixture,
) -> None:
    admin = await school.person("boss", "admin")
    anna = await school.person("anna", "teacher")
    await school.group(admin, "Python 1", anna)

    with caplog.at_level("INFO", logger="app.modules.people.service"):
        response = await school.client.patch(
            f"/api/people/{anna.id}",
            json={"role": "teacher"},
            headers=school.headers(admin),
        )

    assert response.status_code == 200
    assert not any(record.name == "app.modules.people.service" for record in caplog.records)


async def test_role_and_name_changes_are_logged_by_id_without_names(
    school: School,
    caplog: pytest.LogCaptureFixture,
) -> None:
    admin = await school.person("boss", "admin")
    anna = await school.person("anna", nick="Annie")

    with caplog.at_level("INFO"):
        await school.client.patch(
            f"/api/people/{anna.id}",
            json={"name": "Secret Surname", "role": "teacher"},
            headers=school.headers(admin),
        )

    logged = "\n".join(record.getMessage() for record in caplog.records)
    assert f"Role of user {anna.id} changed from student to teacher by user {admin.id}" in logged
    assert "Secret Surname" not in logged
    assert "Annie" not in logged
    assert "anna" not in logged


# --- The command line goes through the same rules ---


@pytest.fixture
def database(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    db = tmp_path / "cli.db"
    engine = create_engine(f"sqlite:///{db.as_posix()}")
    Base.metadata.create_all(engine)
    engine.dispose()
    monkeypatch.setenv("DATABASE_URL", f"sqlite+aiosqlite:///{db.as_posix()}")
    return db


def run_sql(db: Path, sql: str, **params: object) -> list[tuple]:
    engine = create_engine(f"sqlite:///{db.as_posix()}")
    try:
        with engine.begin() as connection:
            result = connection.execute(text(sql), params)
            return list(result.all()) if result.returns_rows else []
    finally:
        engine.dispose()


def cli_user(db: Path, username: str, role: str) -> int:
    assert (
        main(
            ["create-user", "--username", username, "--nick", username.capitalize(), "--password", "secret1"]
        )
        == 0
    )
    run_sql(db, "UPDATE users SET role = :r WHERE username = :u", r=role, u=username)
    return run_sql(db, "SELECT id FROM users WHERE username = :u", u=username)[0][0]


def stored_role(db: Path, username: str) -> str:
    return run_sql(db, "SELECT role FROM users WHERE username = :u", u=username)[0][0]


def cli_group(db: Path, name: str, teacher_id: int, member_ids: tuple[int, ...] = ()) -> None:
    run_sql(db, "INSERT INTO groups (name, teacher_id) VALUES (:n, :t)", n=name, t=teacher_id)
    group_id = run_sql(db, "SELECT id FROM groups WHERE name = :n", n=name)[0][0]
    for member in member_ids:
        run_sql(db, "INSERT INTO group_members (group_id, student_id) VALUES (:g, :s)", g=group_id, s=member)


def test_cli_refuses_to_take_the_role_of_a_teacher_with_groups(
    database: Path,
    capsys: pytest.CaptureFixture[str],
) -> None:
    anna = cli_user(database, "anna", "teacher")
    cli_group(database, "Python 1", anna)
    capsys.readouterr()

    code = main(["set-role", "--username", "anna", "--role", "student"])

    assert code == 2
    assert "Python 1" in capsys.readouterr().err
    assert stored_role(database, "anna") == "teacher"


def test_cli_refuses_to_make_a_student_of_a_group_a_teacher_or_admin(
    database: Path,
    capsys: pytest.CaptureFixture[str],
) -> None:
    anna = cli_user(database, "anna", "teacher")
    bob = cli_user(database, "bob", "student")
    cli_group(database, "Python 1", anna, (bob,))

    assert main(["set-role", "--username", "bob", "--role", "teacher"]) == 2
    assert main(["set-role", "--username", "bob", "--role", "admin"]) == 2

    assert stored_role(database, "bob") == "student"


def test_cli_cannot_make_a_student_of_an_admin_who_teaches_groups(database: Path) -> None:
    boss = cli_user(database, "boss", "admin")
    cli_group(database, "Python 1", boss)

    assert main(["set-role", "--username", "boss", "--role", "student"]) == 2

    assert stored_role(database, "boss") == "admin"


def test_cli_moves_between_admin_and_teacher_even_with_groups(database: Path) -> None:
    anna = cli_user(database, "anna", "teacher")
    cli_group(database, "Python 1", anna)

    assert main(["set-role", "--username", "anna", "--role", "admin"]) == 0
    assert stored_role(database, "anna") == "admin"
    assert main(["set-role", "--username", "anna", "--role", "teacher"]) == 0
    assert stored_role(database, "anna") == "teacher"


def test_cli_still_gives_admin_to_a_student_without_groups(database: Path) -> None:
    cli_user(database, "bob", "student")

    assert main(["set-role", "--username", "bob", "--role", "admin"]) == 0

    assert stored_role(database, "bob") == "admin"


def cli_lesson(db: Path, group_id: int, teacher_id: int, starts_at: str, status: str = "planned") -> None:
    run_sql(
        db,
        "INSERT INTO lessons (group_id, teacher_id, starts_at, ends_at, status, feedback) "
        "VALUES (:g, :t, :s, :s, :st, '')",
        g=group_id,
        t=teacher_id,
        s=starts_at,
        st=status,
    )


def test_cli_refuses_to_take_the_role_of_a_teacher_with_a_planned_lesson_ahead(
    database: Path,
    capsys: pytest.CaptureFixture[str],
) -> None:
    boss = cli_user(database, "boss", "admin")
    lena = cli_user(database, "lena", "teacher")
    cli_group(database, "Python 1", boss)
    group_id = run_sql(database, "SELECT id FROM groups")[0][0]
    cli_lesson(database, group_id, lena, "2040-03-05 10:00:00.000000")
    capsys.readouterr()

    code = main(["set-role", "--username", "lena", "--role", "student"])

    assert code == 2
    assert "planned lessons: 1" in capsys.readouterr().err
    assert stored_role(database, "lena") == "teacher"


def test_cli_lets_go_of_a_teacher_whose_lessons_are_over_or_closed(database: Path) -> None:
    boss = cli_user(database, "boss", "admin")
    lena = cli_user(database, "lena", "teacher")
    cli_group(database, "Python 1", boss)
    group_id = run_sql(database, "SELECT id FROM groups")[0][0]
    cli_lesson(database, group_id, lena, "2021-03-01 10:00:00.000000")
    cli_lesson(database, group_id, lena, "2040-03-05 10:00:00.000000", "cancelled")
    cli_lesson(database, group_id, lena, "2021-03-08 10:00:00.000000", "conducted")

    assert main(["set-role", "--username", "lena", "--role", "student"]) == 0

    assert stored_role(database, "lena") == "student"
