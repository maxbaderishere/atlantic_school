"""Who may call the panel's endpoints: every route of /api/people, /api/groups and /api/lessons, taken from the app."""

import re
from collections.abc import Iterator

import pytest
from fastapi.routing import APIRoute

from app.modules.auth.dependencies import get_admin, get_staff
from main import app
from tests.panel import School, school  # noqa: F401  (the fixture)

PREFIXES = ("/api/people", "/api/groups", "/api/lessons")
TASK = "B2: people and groups"


def _calls(dependant: object) -> Iterator[object]:
    yield getattr(dependant, "call", None)
    for sub in getattr(dependant, "dependencies", []):
        yield from _calls(sub)


def _panel_routes() -> list[tuple[str, str, str | None]]:
    """``(method, path, needed)`` of every panel endpoint; ``needed`` is "admin", "staff" or None."""
    found = []
    for route in app.routes:
        if not isinstance(route, APIRoute) or not route.path.startswith(PREFIXES):
            continue
        calls = set(_calls(route.dependant))
        needed = "admin" if get_admin in calls else "staff" if get_staff in calls else None
        found.extend((method, route.path, needed) for method in sorted(route.methods))
    return found


ROUTES = _panel_routes()
IDS = [f"{method} {path}" for method, path, _ in ROUTES]


def _url(path: str) -> str:
    return re.sub(r"\{[^}]+\}", "1", path)


@pytest.mark.xfail(strict=True, reason=TASK)
def test_the_panel_has_routes_for_people_and_groups() -> None:
    paths = {path for _, path, _ in ROUTES}

    assert any(p.startswith("/api/people") for p in paths)
    assert any(p.startswith("/api/groups") for p in paths)


@pytest.mark.parametrize(("method", "path", "needed"), ROUTES, ids=IDS)
def test_every_panel_route_checks_a_role(method: str, path: str, needed: str | None) -> None:
    assert needed is not None, f"{method} {path} has neither StaffDep nor AdminDep"


@pytest.mark.parametrize(("method", "path", "needed"), ROUTES, ids=IDS)
async def test_a_guest_gets_401(school: School, method: str, path: str, needed: str | None) -> None:  # noqa: F811
    response = await school.client.request(method, _url(path), json={})

    assert response.status_code == 401


@pytest.mark.parametrize(("method", "path", "needed"), ROUTES, ids=IDS)
async def test_a_student_gets_403(school: School, method: str, path: str, needed: str | None) -> None:  # noqa: F811
    student = await school.person("bob")

    response = await school.client.request(method, _url(path), json={}, headers=school.headers(student))

    assert response.status_code == 403
    assert response.json()["data"] == {"code": "forbidden"}


@pytest.mark.parametrize(("method", "path", "needed"), ROUTES, ids=IDS)
async def test_a_disabled_user_gets_401(school: School, method: str, path: str, needed: str | None) -> None:  # noqa: F811
    admin = await school.person("boss", "admin")
    headers = school.headers(admin)
    await school.change(admin, is_active=False)

    response = await school.client.request(method, _url(path), json={}, headers=headers)

    assert response.status_code == 401


@pytest.mark.parametrize(("method", "path", "needed"), ROUTES, ids=IDS)
async def test_a_dismissed_teacher_gets_403_with_the_same_token(
    school: School, method: str, path: str, needed: str | None,  # noqa: F811
) -> None:
    anna = await school.person("anna", "teacher")
    headers = school.headers(anna)
    await school.change(anna, role="student")

    response = await school.client.request(method, _url(path), json={}, headers=headers)

    assert response.status_code == 403


@pytest.mark.parametrize(("method", "path", "needed"), ROUTES, ids=IDS)
async def test_a_teacher_gets_403_on_admin_routes_before_any_lookup(
    school: School, method: str, path: str, needed: str | None,  # noqa: F811
) -> None:
    if needed != "admin":
        pytest.skip("a route for staff")
    anna = await school.person("anna", "teacher")

    # the body is wrong and the id does not exist: the answer is still 403, not 422 or 404
    response = await school.client.request(method, _url(path), json={"junk": 1}, headers=school.headers(anna))

    assert response.status_code == 403
