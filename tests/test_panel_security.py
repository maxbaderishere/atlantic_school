"""Who may call the panel's endpoints: the routes of the panel and of the gallery's check, taken from the app."""

import re
from collections.abc import Iterable, Iterator

import pytest
from fastapi.routing import APIRoute

from app.modules.auth.dependencies import get_admin, get_staff
from main import app
from tests.panel import School, school  # noqa: F401  (the fixture)

PREFIXES = ("/api/people", "/api/groups", "/api/lessons", "/api/gallery/moderation", "/api/payments")
NOT_THE_PANELS = {
    ("POST", "/api/payments"),
    ("GET", "/api/payments/{public_id}"),
    ("POST", "/api/payments/webhooks/{provider_name}"),
}
"""A student buys and looks at their own payment, a provider notifies: ``tests/test_payments.py``."""

EXPECTED_ROLES = {
    ("GET", "/api/people"): "admin",
    ("PATCH", "/api/people/{person_id}"): "admin",
    ("GET", "/api/people/{person_id}/balance"): "admin",
    ("POST", "/api/people/{person_id}/balance"): "admin",
    ("GET", "/api/groups"): "staff",
    ("POST", "/api/groups"): "admin",
    ("PATCH", "/api/groups/{group_id}"): "admin",
    ("DELETE", "/api/groups/{group_id}"): "admin",
    ("GET", "/api/lessons"): "staff",
    ("POST", "/api/lessons"): "staff",
    ("PATCH", "/api/lessons/{lesson_id}"): "staff",
    ("POST", "/api/lessons/{lesson_id}/cancel"): "staff",
    ("POST", "/api/lessons/{lesson_id}/conduct"): "staff",
    ("PUT", "/api/lessons/{lesson_id}/feedback"): "staff",
    ("PUT", "/api/lessons/{lesson_id}/attendance"): "staff",
    ("DELETE", "/api/lessons/{lesson_id}"): "admin",
    ("GET", "/api/gallery/moderation"): "admin",
    ("POST", "/api/gallery/moderation/{entry_id}"): "admin",
    ("GET", "/api/payments"): "admin",
    ("GET", "/api/payments/packages"): "admin",
    ("PATCH", "/api/payments/packages/{package_id}"): "admin",
    ("POST", "/api/payments/{public_id}/refund"): "admin",
}


def _calls(dependant: object) -> Iterator[object]:
    yield getattr(dependant, "call", None)
    for sub in getattr(dependant, "dependencies", []):
        yield from _calls(sub)


def _endpoints(routes: Iterable[object]) -> Iterator[tuple[str, set[str], object]]:
    """Yield ``(path, methods, dependant)`` of every endpoint, also of routers FastAPI includes lazily."""
    for route in routes:
        match route:
            case object(effective_candidates=candidates):
                yield from _endpoints(candidates())
            case object(original_route=object(dependant=dependant), path=path, methods=methods):
                yield path, methods, dependant
            case APIRoute():
                assert route.methods is not None
                yield route.path, route.methods, route.dependant


def _panel_routes() -> list[tuple[str, str, str | None]]:
    """``(method, path, needed)`` of every panel endpoint; ``needed`` is "admin", "staff" or None."""
    found = []
    for path, methods, dependant in _endpoints(app.routes):
        if not path.startswith(PREFIXES):
            continue
        calls = set(_calls(dependant))
        needed = "admin" if get_admin in calls else "staff" if get_staff in calls else None
        found.extend(
            (method, path, needed) for method in sorted(methods) if (method, path) not in NOT_THE_PANELS
        )
    return found


ROUTES = _panel_routes()
IDS = [f"{method} {path}" for method, path, _ in ROUTES]


def _url(path: str) -> str:
    return re.sub(r"\{[^}]+\}", "1", path)


def test_every_panel_route_requires_its_expected_role() -> None:
    assert {(method, path): needed for method, path, needed in ROUTES} == EXPECTED_ROLES


@pytest.mark.parametrize(("method", "path", "needed"), ROUTES, ids=IDS)
async def test_a_guest_gets_401(school: School, method: str, path: str, needed: str | None) -> None:
    response = await school.client.request(method, _url(path), json={})

    assert response.status_code == 401


@pytest.mark.parametrize(("method", "path", "needed"), ROUTES, ids=IDS)
async def test_a_student_gets_403(school: School, method: str, path: str, needed: str | None) -> None:
    student = await school.person("bob")

    response = await school.client.request(method, _url(path), json={}, headers=school.headers(student))

    assert response.status_code == 403
    assert response.json()["data"] == {"code": "forbidden"}


@pytest.mark.parametrize(("method", "path", "needed"), ROUTES, ids=IDS)
async def test_a_disabled_user_gets_401(school: School, method: str, path: str, needed: str | None) -> None:
    admin = await school.person("boss", "admin")
    headers = school.headers(admin)
    await school.change(admin, is_active=False)

    response = await school.client.request(method, _url(path), json={}, headers=headers)

    assert response.status_code == 401


@pytest.mark.parametrize(("method", "path", "needed"), ROUTES, ids=IDS)
async def test_a_dismissed_teacher_gets_403_with_the_same_token(
    school: School,
    method: str,
    path: str,
    needed: str | None,
) -> None:
    anna = await school.person("anna", "teacher")
    headers = school.headers(anna)
    await school.change(anna, role="student")

    response = await school.client.request(method, _url(path), json={}, headers=headers)

    assert response.status_code == 403


@pytest.mark.parametrize(
    ("method", "path"),
    [
        pytest.param(method, path, id=f"{method} {path}")
        for (method, path), role in EXPECTED_ROLES.items()
        if role == "admin"
    ],
)
async def test_a_teacher_gets_403_on_admin_routes_before_any_lookup(
    school: School,
    method: str,
    path: str,
) -> None:
    anna = await school.person("anna", "teacher")

    # the body is wrong and the id does not exist: the answer is still 403, not 422 or 404
    response = await school.client.request(method, _url(path), json={"junk": 1}, headers=school.headers(anna))

    assert response.status_code == 403
