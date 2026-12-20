"""The gallery: a student sends a saved project, an admin checks it, everyone signed in sees what was approved."""

import base64
from typing import Any

import pytest
from httpx import Response
from sqlalchemy import text

from app.modules.users.models import UserModel
from tests.panel import School, school  # noqa: F401  (the fixture)

PNG = b"\x89PNG\r\n\x1a\n" + b"picture" * 4
JPEG = b"\xff\xd8\xff\xe0" + b"picture" * 4


def python_project(code: str = "print('castle')\n") -> dict[str, Any]:
    return {"format": "python", "version": 1, "files": {"main.py": code}}


def encoded(photo: bytes) -> str:
    return base64.b64encode(photo).decode()


class Gallery:
    """What a student, a visitor and an admin do with the gallery, through the API."""

    def __init__(self, school: School) -> None:
        self.school = school

    async def project(
        self, who: UserModel, name: str = "Castle", code: str = "print('castle')\n"
    ) -> dict[str, Any]:
        response = await self.school.post(who, "/api/projects", {"name": name, "data": python_project(code)})
        assert response.status_code == 201, response.text
        return response.json()

    async def save(self, who: UserModel, project: dict[str, Any], code: str) -> None:
        body = {"data": python_project(code), "revision": project["revision"]}
        response = await self.school.patch(who, f"/api/projects/{project['id']}", body)
        assert response.status_code == 200, response.text

    async def submit(self, who: UserModel, project_id: int, **body: Any) -> Response:
        return await self.school.client.put(
            f"/api/gallery/mine/{project_id}",
            json={"title": "My castle"} | body,
            headers=self.school.headers(who),
        )

    async def sent(self, who: UserModel, project_id: int, **body: Any) -> dict[str, Any]:
        response = await self.submit(who, project_id, **body)
        assert response.status_code == 200, response.text
        return response.json()

    async def get(self, who: UserModel, url: str = "", **params: Any) -> Response:
        return await self.school.client.get(
            f"/api/gallery{url}", params=params, headers=self.school.headers(who)
        )

    async def review(self, who: UserModel, entry: dict[str, Any], status: str, **body: Any) -> Response:
        body = {"status": status, "revision": entry["revision"]} | body
        return await self.school.post(who, f"/api/gallery/moderation/{entry['id']}", body)

    async def published(self, who: UserModel, admin: UserModel, **body: Any) -> dict[str, Any]:
        project = await self.project(who)
        entry = await self.sent(who, project["id"], **body)
        response = await self.review(admin, entry, "approved")
        assert response.status_code == 200, response.text
        return response.json() | {"project_id": project["id"]}


@pytest.fixture
def gallery(school: School) -> Gallery:
    return Gallery(school)


@pytest.fixture
async def boss(school: School) -> UserModel:
    return await school.person("boss", "admin")


@pytest.fixture
async def bob(school: School) -> UserModel:
    return await school.person("bob", name="Robert Realname")


@pytest.fixture
async def cat(school: School) -> UserModel:
    return await school.person("cat")


async def test_empty_gallery_and_every_moderation_filter_return_empty_lists(
    gallery: Gallery,
    boss: UserModel,
    bob: UserModel,
) -> None:
    published = await gallery.get(bob)
    assert published.status_code == 200
    assert published.json() == []
    for status in ("pending", "approved", "rejected"):
        response = await gallery.get(boss, "/moderation", status=status)
        assert response.status_code == 200
        assert response.json() == []


async def test_a_sent_project_waits_for_the_check_and_nobody_else_sees_it(
    gallery: Gallery,
    bob: UserModel,
    cat: UserModel,
) -> None:
    project = await gallery.project(bob)

    entry = await gallery.sent(bob, project["id"], title="  My castle ", description="Four towers")

    assert entry["status"] == "pending"
    assert entry["title"] == "My castle"
    assert entry["description"] == "Four towers"
    assert entry["project_id"] == project["id"]
    assert (await gallery.get(cat)).json() == []
    assert (await gallery.get(cat, f"/{entry['id']}")).status_code == 404
    assert (await gallery.get(bob, f"/{entry['id']}")).status_code == 200


async def test_an_approved_project_is_seen_by_everyone_with_its_code(
    gallery: Gallery,
    boss: UserModel,
    bob: UserModel,
    cat: UserModel,
) -> None:
    entry = await gallery.published(bob, boss)

    cards = (await gallery.get(cat)).json()
    opened = (await gallery.get(cat, f"/{entry['id']}")).json()

    assert [card["id"] for card in cards] == [entry["id"]]
    assert "data" not in cards[0]
    assert opened["data"] == python_project()


async def test_the_gallery_shows_the_nick_and_never_the_real_name_or_login(
    gallery: Gallery,
    boss: UserModel,
    bob: UserModel,
    cat: UserModel,
) -> None:
    entry = await gallery.published(bob, boss)

    for url in ("", f"/{entry['id']}"):
        answer = await gallery.get(cat, url)
        assert bob.mc_nick in answer.text
        assert "Robert Realname" not in answer.text
        assert "username" not in answer.text


async def test_the_admin_sees_the_queue_the_longest_waiting_first(
    gallery: Gallery,
    boss: UserModel,
    bob: UserModel,
    cat: UserModel,
) -> None:
    first = await gallery.sent(bob, (await gallery.project(bob))["id"], title="First")
    second = await gallery.sent(cat, (await gallery.project(cat))["id"], title="Second")

    queue = (await gallery.get(boss, "/moderation")).json()

    assert [entry["id"] for entry in queue] == [first["id"], second["id"]]
    assert (await gallery.get(boss, f"/{first['id']}")).json()["data"] == python_project()


async def test_a_rejected_project_stays_out_and_the_author_reads_why(
    gallery: Gallery,
    boss: UserModel,
    bob: UserModel,
    cat: UserModel,
) -> None:
    project = await gallery.project(bob)
    entry = await gallery.sent(bob, project["id"])

    response = await gallery.review(boss, entry, "rejected", note="Please add a description")

    assert response.status_code == 200
    mine = (await gallery.get(bob, "/mine")).json()
    assert [(e["status"], e["note"]) for e in mine] == [("rejected", "Please add a description")]
    assert (await gallery.get(cat)).json() == []
    assert (await gallery.get(boss, "/moderation")).json() == []
    assert len((await gallery.get(boss, "/moderation", status="rejected")).json()) == 1


async def test_an_approved_project_can_be_taken_down(
    gallery: Gallery,
    boss: UserModel,
    bob: UserModel,
    cat: UserModel,
) -> None:
    entry = await gallery.published(bob, boss)

    assert (await gallery.review(boss, entry, "rejected")).status_code == 200

    assert (await gallery.get(cat)).json() == []
    assert (await gallery.get(cat, f"/{entry['id']}")).status_code == 404


async def test_later_changes_of_the_project_do_not_reach_the_gallery(
    gallery: Gallery,
    boss: UserModel,
    bob: UserModel,
    cat: UserModel,
) -> None:
    project = await gallery.project(bob)
    entry = await gallery.sent(bob, project["id"])
    await gallery.review(boss, entry, "approved")

    await gallery.save(bob, project, "print('something nobody checked')\n")

    assert (await gallery.get(cat, f"/{entry['id']}")).json()["data"] == python_project()


async def test_sending_again_replaces_the_entry_and_needs_a_new_check(
    gallery: Gallery,
    boss: UserModel,
    bob: UserModel,
    cat: UserModel,
) -> None:
    project = await gallery.project(bob)
    entry = await gallery.sent(bob, project["id"])
    await gallery.review(boss, entry, "rejected", note="Too short")
    await gallery.save(bob, project, "print('bigger')\n")

    again = await gallery.sent(bob, project["id"], title="Bigger castle")

    assert again["id"] == entry["id"]
    assert (again["status"], again["note"], again["title"]) == ("pending", None, "Bigger castle")
    assert (await gallery.get(cat)).json() == []
    assert (await gallery.get(boss, f"/{entry['id']}")).json()["data"] == python_project("print('bigger')\n")


async def test_the_admin_cannot_approve_a_version_that_was_replaced_meanwhile(
    gallery: Gallery,
    boss: UserModel,
    bob: UserModel,
    cat: UserModel,
) -> None:
    project = await gallery.project(bob)
    seen = await gallery.sent(bob, project["id"])
    await gallery.save(bob, project, "print('swapped')\n")
    await gallery.sent(bob, project["id"])

    response = await gallery.review(boss, seen, "approved")

    assert response.status_code == 409
    assert response.json()["data"] == {"code": "gallery_entry_changed"}
    assert (await gallery.get(cat)).json() == []


@pytest.mark.parametrize(("photo", "kind"), [(PNG, "image/png"), (JPEG, "image/jpeg")], ids=["png", "jpeg"])
async def test_the_photo_is_seen_once_the_project_is_approved(
    gallery: Gallery,
    boss: UserModel,
    bob: UserModel,
    cat: UserModel,
    photo: bytes,
    kind: str,
) -> None:
    project = await gallery.project(bob)
    entry = await gallery.sent(bob, project["id"], photo=encoded(photo))
    assert entry["has_photo"] is True
    assert (await gallery.get(cat, f"/{entry['id']}/photo")).status_code == 404
    assert (await gallery.get(boss, f"/{entry['id']}/photo")).content == photo

    await gallery.review(boss, entry, "approved")

    answer = await gallery.get(cat, f"/{entry['id']}/photo")
    assert answer.content == photo
    assert answer.headers["content-type"] == kind
    assert answer.headers["x-content-type-options"] == "nosniff"


async def test_sending_again_keeps_the_photo_unless_it_is_replaced_or_removed(
    gallery: Gallery,
    bob: UserModel,
) -> None:
    project_id = (await gallery.project(bob))["id"]
    entry = await gallery.sent(bob, project_id, photo=encoded(PNG))
    photo = f"/{entry['id']}/photo"

    assert (await gallery.sent(bob, project_id))["has_photo"] is True
    assert (await gallery.get(bob, photo)).content == PNG
    await gallery.sent(bob, project_id, photo=encoded(JPEG))
    assert (await gallery.get(bob, photo)).content == JPEG
    assert (await gallery.sent(bob, project_id, photo=None))["has_photo"] is False
    assert (await gallery.get(bob, photo)).status_code == 404


@pytest.mark.parametrize(
    "body",
    [
        {"title": "   "},
        {"title": "x" * 65},
        {"title": "line\nbreak"},
        {"description": "x" * 1001},
        {"description": "nul\x00"},
        {"photo": encoded(b"<svg onload='alert(1)'/>")},
        {"photo": encoded(PNG + b"x" * (1024 * 1024))},
        {"photo": "not base64!"},
        {"status": "approved"},
    ],
    ids=["blank", "long-title", "two-lines", "long-text", "nul", "svg", "big-photo", "not-base64", "status"],
)
async def test_a_wrong_submission_is_refused(gallery: Gallery, bob: UserModel, body: dict[str, Any]) -> None:
    project = await gallery.project(bob)

    response = await gallery.submit(bob, project["id"], **body)

    assert response.status_code == 422
    assert (await gallery.get(bob, "/mine")).json() == []


async def test_only_the_owner_sends_and_withdraws_a_project(
    gallery: Gallery,
    boss: UserModel,
    bob: UserModel,
    cat: UserModel,
) -> None:
    entry = await gallery.published(bob, boss)
    url = f"/api/gallery/mine/{entry['project_id']}"
    client, headers = gallery.school.client, gallery.school.headers

    stolen = await gallery.submit(cat, entry["project_id"])
    removed = await client.delete(url, headers=headers(cat))

    assert (stolen.status_code, stolen.json()["data"]["code"]) == (404, "project_not_found")
    assert (removed.status_code, removed.json()["data"]["code"]) == (404, "gallery_entry_not_found")
    assert len((await gallery.get(cat)).json()) == 1
    assert (await client.delete(url, headers=headers(bob))).status_code == 204
    assert (await gallery.get(cat)).json() == []
    assert (await gallery.get(bob, "/mine")).json() == []


async def test_deleting_the_project_takes_it_out_of_the_gallery(
    gallery: Gallery,
    boss: UserModel,
    bob: UserModel,
    cat: UserModel,
) -> None:
    # SQLite follows ON DELETE CASCADE only when asked; PostgreSQL always does
    await gallery.school.session.execute(text("PRAGMA foreign_keys = ON"))
    entry = await gallery.published(bob, boss)

    response = await gallery.school.client.delete(
        f"/api/projects/{entry['project_id']}",
        headers=gallery.school.headers(bob),
    )

    assert response.status_code == 204
    assert (await gallery.get(cat)).json() == []


async def test_the_gallery_comes_in_pages_the_newest_first(
    gallery: Gallery,
    boss: UserModel,
    bob: UserModel,
    cat: UserModel,
) -> None:
    ids = []
    for number in range(3):
        project = await gallery.project(bob, name=f"Castle {number}")
        entry = await gallery.sent(bob, project["id"])
        await gallery.review(boss, entry, "approved")
        ids.append(entry["id"])

    first = (await gallery.get(cat, limit=2)).json()
    rest = (await gallery.get(cat, limit=2, offset=2)).json()

    assert [entry["id"] for entry in first + rest] == ids[::-1]


async def test_a_guest_sees_nothing(school: School) -> None:
    for url in ("/api/gallery", "/api/gallery/mine", "/api/gallery/1", "/api/gallery/1/photo"):
        assert (await school.client.get(url)).status_code == 401


async def test_a_teacher_does_not_moderate(gallery: Gallery, bob: UserModel) -> None:
    anna = await gallery.school.person("anna", "teacher")
    entry = await gallery.sent(bob, (await gallery.project(bob))["id"])

    assert (await gallery.get(anna, "/moderation")).status_code == 403
    assert (await gallery.review(anna, entry, "approved")).status_code == 403
    assert (await gallery.get(anna, f"/{entry['id']}")).status_code == 404
