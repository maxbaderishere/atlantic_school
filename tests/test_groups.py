"""Groups: the admin makes them and fills them with students, a teacher only reads his own."""

import asyncio
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect

from tests.panel import School, school  # noqa: F401  (the fixture)

ROOT = Path(__file__).resolve().parents[1]
PERSON_REF = {"id", "name", "mc_nick", "username"}


async def test_the_admin_creates_a_group_with_a_teacher_and_students(school: School) -> None:
    admin = await school.person("boss", "admin")
    anna = await school.person("anna", "teacher", nick="Annie", name="Anna Smith")
    zed = await school.person("zed", nick="Zed")
    bob = await school.person("bob", nick="Bobby")

    response = await school.client.post(
        "/api/groups",
        json={"name": " Python 1 ", "teacher_id": anna.id, "member_ids": [zed.id, bob.id]},
        headers=school.headers(admin),
    )

    assert response.status_code == 201
    group = response.json()
    assert set(group) == {"id", "name", "teacher", "members", "kind"}
    assert group["name"] == "Python 1"
    assert group["teacher"] == {"id": anna.id, "name": "Anna Smith", "mc_nick": "Annie", "username": "anna"}
    assert [m["username"] for m in group["members"]] == ["bob", "zed"]
    assert all(set(m) == PERSON_REF for m in group["members"])


async def test_an_admin_may_teach_a_group_and_a_member_listed_twice_counts_once(school: School) -> None:
    admin = await school.person("boss", "admin")
    bob = await school.person("bob")

    response = await school.client.post(
        "/api/groups",
        json={"name": "Mine", "teacher_id": admin.id, "member_ids": [bob.id, bob.id]},
        headers=school.headers(admin),
    )

    assert response.status_code == 201
    assert [m["id"] for m in response.json()["members"]] == [bob.id]


async def test_a_teacher_sees_only_own_groups_and_the_admin_sees_all(school: School) -> None:
    admin = await school.person("boss", "admin")
    anna = await school.person("anna", "teacher")
    olga = await school.person("olga", "teacher")
    bob = await school.person("bob")
    await school.group(admin, "A group", anna, [bob])
    await school.group(admin, "B group", olga, [bob])
    await school.group(admin, "C group", admin)

    mine = await school.client.get("/api/groups", headers=school.headers(anna))
    theirs = await school.client.get("/api/groups", headers=school.headers(olga))
    everything = await school.client.get("/api/groups", headers=school.headers(admin))

    assert [g["name"] for g in mine.json()] == ["A group"]
    assert [g["name"] for g in theirs.json()] == ["B group"]
    assert sorted(g["name"] for g in everything.json()) == ["A group", "B group", "C group"]


async def test_a_teacher_with_no_groups_sees_an_empty_list(school: School) -> None:
    anna = await school.person("anna", "teacher")

    response = await school.client.get("/api/groups", headers=school.headers(anna))

    assert response.status_code == 200
    assert response.json() == []


async def test_a_student_can_be_in_groups_of_different_teachers(school: School) -> None:
    admin = await school.person("boss", "admin")
    anna = await school.person("anna", "teacher")
    olga = await school.person("olga", "teacher")
    bob = await school.person("bob")

    await school.group(admin, "A group", anna, [bob])
    await school.group(admin, "B group", olga, [bob])

    for teacher in (anna, olga):
        groups = (await school.client.get("/api/groups", headers=school.headers(teacher))).json()
        assert [m["id"] for m in groups[0]["members"]] == [bob.id]


async def test_the_teacher_of_a_group_cannot_be_a_student(school: School) -> None:
    admin = await school.person("boss", "admin")
    bob = await school.person("bob")

    response = await school.client.post(
        "/api/groups",
        json={"name": "G1", "teacher_id": bob.id, "member_ids": []},
        headers=school.headers(admin),
    )

    assert response.status_code == 409
    assert response.json()["data"] == {"code": "wrong_role"}
    assert (await school.client.get("/api/groups", headers=school.headers(admin))).json() == []


@pytest.mark.parametrize("role", ["teacher", "admin"])
async def test_a_member_of_a_group_must_be_a_student(school: School, role: str) -> None:
    admin = await school.person("boss", "admin")
    anna = await school.person("anna", "teacher")
    other = await school.person("other", role)

    response = await school.client.post(
        "/api/groups",
        json={"name": "G2", "teacher_id": anna.id, "member_ids": [other.id]},
        headers=school.headers(admin),
    )

    assert response.status_code == 409
    assert response.json()["data"] == {"code": "wrong_role"}
    assert (await school.client.get("/api/groups", headers=school.headers(admin))).json() == []


async def test_unknown_or_disabled_people_are_not_found(school: School) -> None:
    admin = await school.person("boss", "admin")
    anna = await school.person("anna", "teacher")
    gone = await school.person("gone")
    await school.change(gone, is_active=False)
    headers = school.headers(admin)

    unknown_teacher = await school.client.post(
        "/api/groups",
        json={"name": "G1", "teacher_id": 999, "member_ids": []},
        headers=headers,
    )
    unknown_member = await school.client.post(
        "/api/groups",
        json={"name": "G2", "teacher_id": anna.id, "member_ids": [999]},
        headers=headers,
    )
    disabled_member = await school.client.post(
        "/api/groups",
        json={"name": "G3", "teacher_id": anna.id, "member_ids": [gone.id]},
        headers=headers,
    )

    for response in (unknown_teacher, unknown_member, disabled_member):
        assert response.status_code == 404
        assert response.json()["data"] == {"code": "person_not_found"}


@pytest.mark.parametrize("name", ["", "   ", "x" * 65])
async def test_a_group_name_is_1_to_64_characters(school: School, name: str) -> None:
    admin = await school.person("boss", "admin")

    response = await school.client.post(
        "/api/groups",
        json={"name": name, "teacher_id": admin.id, "member_ids": []},
        headers=school.headers(admin),
    )

    assert response.status_code == 422


async def test_group_names_are_unique(school: School) -> None:
    admin = await school.person("boss", "admin")
    anna = await school.person("anna", "teacher")
    first = await school.group(admin, "Python 1", anna)
    await school.group(admin, "Python 2", anna)
    headers = school.headers(admin)

    created = await school.client.post(
        "/api/groups",
        json={"name": "Python 1", "teacher_id": anna.id, "member_ids": []},
        headers=headers,
    )
    renamed = await school.client.patch(
        f"/api/groups/{first['id']}", json={"name": "Python 2"}, headers=headers
    )
    unchanged = await school.client.patch(
        f"/api/groups/{first['id']}", json={"name": "Python 1"}, headers=headers
    )

    assert created.status_code == 409
    assert created.json()["data"] == {"code": "group_name_taken"}
    assert renamed.status_code == 409
    assert renamed.json()["data"] == {"code": "group_name_taken"}
    assert unchanged.status_code == 200


async def test_two_requests_with_one_name_make_one_group(school: School) -> None:
    admin = await school.person("boss", "admin")
    anna = await school.person("anna", "teacher")
    body = {"name": "Python 1", "teacher_id": anna.id, "member_ids": []}

    first, second = await asyncio.gather(
        school.client.post("/api/groups", json=body, headers=school.headers(admin)),
        school.client.post("/api/groups", json=body, headers=school.headers(admin)),
    )

    assert sorted([first.status_code, second.status_code]) == [201, 409]


async def test_the_admin_changes_name_teacher_and_members(school: School) -> None:
    admin = await school.person("boss", "admin")
    anna = await school.person("anna", "teacher")
    olga = await school.person("olga", "teacher")
    bob = await school.person("bob")
    cat = await school.person("cat")
    group = await school.group(admin, "Python 1", anna, [bob])
    url, headers = f"/api/groups/{group['id']}", school.headers(admin)

    response = await school.client.patch(
        url,
        json={"name": "Python 2", "teacher_id": olga.id, "member_ids": [cat.id]},
        headers=headers,
    )

    assert response.status_code == 200
    assert response.json()["name"] == "Python 2"
    assert response.json()["teacher"]["id"] == olga.id
    assert [m["id"] for m in response.json()["members"]] == [cat.id]
    assert [
        g["name"] for g in (await school.client.get("/api/groups", headers=school.headers(anna))).json()
    ] == []
    assert [
        g["name"] for g in (await school.client.get("/api/groups", headers=school.headers(olga))).json()
    ] == ["Python 2"]


async def test_a_partial_change_keeps_the_rest_and_an_empty_list_empties_the_group(school: School) -> None:
    admin = await school.person("boss", "admin")
    anna = await school.person("anna", "teacher")
    bob = await school.person("bob")
    group = await school.group(admin, "Python 1", anna, [bob])
    url, headers = f"/api/groups/{group['id']}", school.headers(admin)

    renamed = await school.client.patch(url, json={"name": "Python 3"}, headers=headers)
    emptied = await school.client.patch(url, json={"member_ids": []}, headers=headers)

    assert [m["id"] for m in renamed.json()["members"]] == [bob.id]
    assert renamed.json()["teacher"]["id"] == anna.id
    assert emptied.json()["members"] == []


async def test_a_change_with_nothing_in_it_or_with_a_wrong_person_is_refused(school: School) -> None:
    admin = await school.person("boss", "admin")
    anna = await school.person("anna", "teacher")
    bob = await school.person("bob")
    group = await school.group(admin, "Python 1", anna, [bob])
    url, headers = f"/api/groups/{group['id']}", school.headers(admin)

    empty = await school.client.patch(url, json={}, headers=headers)
    student_teacher = await school.client.patch(url, json={"teacher_id": bob.id}, headers=headers)
    teacher_member = await school.client.patch(url, json={"member_ids": [anna.id]}, headers=headers)
    unknown = await school.client.patch(url, json={"member_ids": [999]}, headers=headers)

    assert empty.status_code == 422
    assert (student_teacher.status_code, teacher_member.status_code) == (409, 409)
    assert unknown.status_code == 404
    kept = (await school.client.get("/api/groups", headers=headers)).json()[0]
    assert (kept["teacher"]["id"], [m["id"] for m in kept["members"]]) == (anna.id, [bob.id])


async def test_changing_or_deleting_an_unknown_group_is_404(school: School) -> None:
    admin = await school.person("boss", "admin")
    headers = school.headers(admin)

    patched = await school.client.patch("/api/groups/999", json={"name": "X"}, headers=headers)
    deleted = await school.client.delete("/api/groups/999", headers=headers)

    for response in (patched, deleted):
        assert response.status_code == 404
        assert response.json()["data"] == {"code": "group_not_found"}


async def test_the_admin_deletes_a_group_and_its_students_stay(school: School) -> None:
    admin = await school.person("boss", "admin")
    anna = await school.person("anna", "teacher")
    bob = await school.person("bob")
    group = await school.group(admin, "Python 1", anna, [bob])

    deleted = await school.client.delete(f"/api/groups/{group['id']}", headers=school.headers(admin))
    people = await school.client.get("/api/people", headers=school.headers(admin))

    assert deleted.status_code == 204
    assert (await school.client.get("/api/groups", headers=school.headers(admin))).json() == []
    assert {p["username"] for p in people.json()} == {"boss", "anna", "bob"}


async def test_a_teacher_cannot_change_groups_whatever_their_ids(school: School) -> None:
    admin = await school.person("boss", "admin")
    anna = await school.person("anna", "teacher")
    olga = await school.person("olga", "teacher")
    group = await school.group(admin, "Python 1", olga)
    headers = school.headers(anna)

    responses = [
        await school.client.post(
            "/api/groups", json={"name": "Mine", "teacher_id": anna.id, "member_ids": []}, headers=headers
        ),
        await school.client.patch(f"/api/groups/{group['id']}", json={"name": "Taken"}, headers=headers),
        await school.client.patch("/api/groups/999", json={"name": "Taken"}, headers=headers),
        await school.client.delete(f"/api/groups/{group['id']}", headers=headers),
        await school.client.delete("/api/groups/999", headers=headers),
    ]

    assert [r.status_code for r in responses] == [403] * 5
    assert [
        g["name"] for g in (await school.client.get("/api/groups", headers=school.headers(admin))).json()
    ] == ["Python 1"]


@pytest.mark.parametrize(
    ("method", "url", "body"),
    [
        ("POST", "/api/groups", {"name": "G", "teacher_id": 1, "member_ids": [], "id": 5}),
        ("PATCH", "/api/groups/1", {"name": "G", "created_at": "2020-01-01"}),
    ],
)
async def test_group_requests_forbid_extra_fields(
    school: School, method: str, url: str, body: dict[str, object]
) -> None:
    admin = await school.person("boss", "admin")

    response = await school.client.request(method, url, json=body, headers=school.headers(admin))

    assert response.status_code == 422


async def test_group_changes_are_logged_without_names(
    school: School, caplog: pytest.LogCaptureFixture
) -> None:
    admin = await school.person("boss", "admin")
    anna = await school.person("anna", "teacher", nick="Annie")

    with caplog.at_level("INFO"):
        group = await school.group(admin, "Secret Club", anna)
        await school.client.patch(
            f"/api/groups/{group['id']}", json={"name": "Secret Club 2"}, headers=school.headers(admin)
        )
        await school.client.delete(f"/api/groups/{group['id']}", headers=school.headers(admin))

    logged = "\n".join(
        record.getMessage() for record in caplog.records if record.name.startswith("app.modules")
    )
    assert str(group["id"]) in logged
    assert "Secret Club" not in logged
    assert "Annie" not in logged


def test_the_migration_makes_the_group_tables(tmp_path: Path) -> None:
    db = tmp_path / "groups.db"
    config = Config(str(ROOT / "alembic.ini"))
    config.set_main_option("script_location", str(ROOT / "migrations"))
    config.set_main_option("sqlalchemy.url", f"sqlite+aiosqlite:///{db.as_posix()}")

    command.upgrade(config, "head")

    engine = create_engine(f"sqlite:///{db.as_posix()}")
    try:
        tables = set(inspect(engine).get_table_names())
        assert {"groups", "group_members"} <= tables
        assert {c["name"] for c in inspect(engine).get_columns("groups")} == {
            "id",
            "name",
            "teacher_id",
            "created_at",
            "kind",
        }
        assert {c["name"] for c in inspect(engine).get_columns("group_members")} == {
            "group_id",
            "student_id",
            "joined_at",
        }
    finally:
        engine.dispose()


# --- B3: members who stay are accepted as they are ---


async def test_a_disabled_student_who_stays_does_not_block_a_change_of_the_list(school: School) -> None:
    admin = await school.person("boss", "admin")
    anna = await school.person("anna", "teacher")
    bob, cat = await school.person("bob"), await school.person("cat")
    group = await school.group(admin, "Python 1", anna, [bob])
    await school.change(bob, is_active=False)

    response = await school.client.patch(
        f"/api/groups/{group['id']}",
        json={"member_ids": [bob.id, cat.id]},
        headers=school.headers(admin),
    )

    assert response.status_code == 200
    assert [m["username"] for m in response.json()["members"]] == ["bob", "cat"]


async def test_a_disabled_teacher_who_stays_does_not_block_a_rename(school: School) -> None:
    admin = await school.person("boss", "admin")
    anna = await school.person("anna", "teacher")
    group = await school.group(admin, "Python 1", anna)
    await school.change(anna, is_active=False)

    response = await school.client.patch(
        f"/api/groups/{group['id']}",
        json={"name": "Python 2", "teacher_id": anna.id},
        headers=school.headers(admin),
    )

    assert response.status_code == 200
    assert response.json()["name"] == "Python 2"


async def test_a_newly_added_person_must_still_be_active_and_a_student(school: School) -> None:
    admin = await school.person("boss", "admin")
    anna, olga = await school.person("anna", "teacher"), await school.person("olga", "teacher")
    bob, cat = await school.person("bob"), await school.person("cat")
    group = await school.group(admin, "Python 1", anna, [bob])
    await school.change(cat, is_active=False)
    url, headers = f"/api/groups/{group['id']}", school.headers(admin)

    disabled = await school.client.patch(url, json={"member_ids": [bob.id, cat.id]}, headers=headers)
    teacher = await school.client.patch(url, json={"member_ids": [bob.id, olga.id]}, headers=headers)
    await school.change(olga, is_active=False)
    new_teacher = await school.client.patch(url, json={"teacher_id": olga.id}, headers=headers)

    assert (disabled.status_code, disabled.json()["data"]) == (404, {"code": "person_not_found"})
    assert (teacher.status_code, teacher.json()["data"]) == (409, {"code": "wrong_role"})
    assert (new_teacher.status_code, new_teacher.json()["data"]) == (404, {"code": "person_not_found"})


# --- the kind of a group ---


async def test_a_group_is_of_the_kind_group_unless_the_admin_says_otherwise(school: School) -> None:
    admin = await school.person("boss", "admin")
    bob = await school.person("bob")
    headers = school.headers(admin)

    plain = await school.group(admin, "Python 1", admin, [bob])
    individual = await school.client.post(
        "/api/groups",
        json={"name": "Bob", "teacher_id": admin.id, "member_ids": [bob.id], "kind": "individual"},
        headers=headers,
    )
    listed = (await school.client.get("/api/groups", headers=headers)).json()

    assert plain["kind"] == "group"
    assert individual.status_code == 201
    assert {g["name"]: g["kind"] for g in listed} == {"Python 1": "group", "Bob": "individual"}


async def test_an_individual_group_is_not_created_with_two_students(school: School) -> None:
    admin = await school.person("boss", "admin")
    bob, cat = await school.person("bob"), await school.person("cat")
    headers = school.headers(admin)

    response = await school.client.post(
        "/api/groups",
        json={"name": "Two", "teacher_id": admin.id, "member_ids": [bob.id, cat.id], "kind": "individual"},
        headers=headers,
    )

    assert response.status_code == 409
    assert response.json()["data"] == {"code": "individual_group_full"}
    assert (await school.client.get("/api/groups", headers=headers)).json() == []


async def test_a_second_student_is_not_added_to_an_individual_group(school: School) -> None:
    admin = await school.person("boss", "admin")
    bob, cat = await school.person("bob"), await school.person("cat")
    group = await school.group(admin, "Bob", admin, [bob])
    url, headers = f"/api/groups/{group['id']}", school.headers(admin)
    await school.client.patch(url, json={"kind": "individual"}, headers=headers)

    added = await school.client.patch(url, json={"member_ids": [bob.id, cat.id]}, headers=headers)
    replaced = await school.client.patch(url, json={"member_ids": [cat.id]}, headers=headers)

    assert added.status_code == 409
    assert added.json()["data"] == {"code": "individual_group_full"}
    assert replaced.status_code == 200
    assert [m["id"] for m in replaced.json()["members"]] == [cat.id]
    assert replaced.json()["kind"] == "individual"


async def test_a_group_of_two_students_does_not_become_individual(school: School) -> None:
    admin = await school.person("boss", "admin")
    bob, cat = await school.person("bob"), await school.person("cat")
    group = await school.group(admin, "Python 1", admin, [bob, cat])
    url, headers = f"/api/groups/{group['id']}", school.headers(admin)

    refused = await school.client.patch(url, json={"kind": "individual"}, headers=headers)
    kept = (await school.client.get("/api/groups", headers=headers)).json()[0]
    together = await school.client.patch(
        url, json={"kind": "individual", "member_ids": [bob.id]}, headers=headers
    )
    back = await school.client.patch(
        url, json={"kind": "group", "member_ids": [bob.id, cat.id]}, headers=headers
    )

    assert refused.status_code == 409
    assert refused.json()["data"] == {"code": "individual_group_full"}
    assert kept["kind"] == "group"
    assert (together.status_code, together.json()["kind"]) == (200, "individual")
    assert (back.status_code, back.json()["kind"]) == (200, "group")


async def test_a_teacher_cannot_change_the_kind_of_a_group(school: School) -> None:
    admin = await school.person("boss", "admin")
    anna = await school.person("anna", "teacher")
    group = await school.group(admin, "Python 1", anna)

    response = await school.client.patch(
        f"/api/groups/{group['id']}", json={"kind": "individual"}, headers=school.headers(anna)
    )
    listed = (await school.client.get("/api/groups", headers=school.headers(anna))).json()

    assert response.status_code == 403
    assert listed[0]["kind"] == "group"


@pytest.mark.parametrize("kind", ["private", None])
async def test_an_unknown_kind_of_a_group_is_refused(school: School, kind: str | None) -> None:
    admin = await school.person("boss", "admin")
    group = await school.group(admin, "Python 1", admin)

    response = await school.client.patch(
        f"/api/groups/{group['id']}", json={"kind": kind}, headers=school.headers(admin)
    )

    assert response.status_code == 422
