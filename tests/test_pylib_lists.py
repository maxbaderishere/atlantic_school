"""McConstructor's 1-based list helpers: ``atlantic_school._lists``."""

import sys
import types
from collections.abc import Iterator

import pytest

_lists = types.ModuleType("_lists")
"""Replaced by the real ``atlantic_school._lists`` for each test (see ``fake_browser``)."""


@pytest.fixture(autouse=True)
def fake_browser(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    """Import ``atlantic_school._lists`` against fake browser modules, as in ``test_pylib_scripts.py``."""
    global _lists
    js = types.ModuleType("js")
    js.Atomics = types.SimpleNamespace(wait=lambda *args: None)  # type: ignore[attr-defined]
    js.interruptState = object()  # type: ignore[attr-defined]
    js.mcToken = "run-1"  # type: ignore[attr-defined]
    js.XMLHttpRequest = object  # type: ignore[attr-defined]
    pyodide_js = types.ModuleType("pyodide_js")
    pyodide_js.checkInterrupt = lambda: None  # type: ignore[attr-defined]
    ffi = types.ModuleType("pyodide.ffi")
    ffi.JsException = type("JsException", (Exception,), {})  # type: ignore[attr-defined]
    fakes = {"js": js, "pyodide_js": pyodide_js, "pyodide": types.ModuleType("pyodide"), "pyodide.ffi": ffi}
    for name, module in fakes.items():
        monkeypatch.setitem(sys.modules, name, module)
    owned = ("mc", "atlantic_school")
    for name in [n for n in sys.modules if n in owned or n.startswith(("mc.", "atlantic_school."))]:
        monkeypatch.delitem(sys.modules, name)

    from atlantic_school import _lists as lists

    _lists = lists
    yield
    for name in [n for n in sys.modules if n in owned or n.startswith(("mc.", "atlantic_school."))]:
        del sys.modules[name]


def test_item_counts_from_one() -> None:
    assert _lists.list_item(["a", "b", "c"], 1) == "a"
    assert _lists.list_item(["a", "b", "c"], 3.0) == "c"


def test_set_replaces() -> None:
    items = ["a", "b"]
    _lists.list_set(items, 2, "z")
    assert items == ["a", "z"]


def test_insert_goes_before_and_len_plus_one_appends() -> None:
    items = ["a", "b"]
    _lists.list_insert(items, 1, "x")
    _lists.list_insert(items, 4, "y")
    assert items == ["x", "a", "b", "y"]


def test_remove_by_number() -> None:
    items = ["a", "b", "c"]
    _lists.list_remove(items, 2)
    assert items == ["a", "c"]


def test_append() -> None:
    items = [1]
    _lists.list_append(items, 2)
    assert items == [1, 2]


def test_remove_value() -> None:
    items = ["a", "b", "a"]
    _lists.list_remove_value(items, "a")
    assert items == ["b", "a"]


def test_remove_value_missing() -> None:
    with pytest.raises(ValueError, match="the list has no item "):
        _lists.list_remove_value(["a"], "z")


@pytest.mark.parametrize("number", [0, 3, 2.5])
def test_bad_number_is_index_error(number: float) -> None:
    for call in (
        lambda: _lists.list_item(["a", "b"], number),
        lambda: _lists.list_set(["a", "b"], number, 1),
        lambda: _lists.list_remove(["a", "b"], number),
    ):
        with pytest.raises(IndexError, match="the list has no item number"):
            call()


def test_insert_past_the_end_by_two() -> None:
    with pytest.raises(IndexError, match="the list has no item number"):
        _lists.list_insert(["a"], 3, "x")
    with pytest.raises(IndexError, match="the list has no item number"):
        _lists.list_insert(["a"], 0, "x")


@pytest.mark.parametrize("number", [True, "1", None])
def test_number_of_wrong_type(number: object) -> None:
    with pytest.raises(TypeError, match="the number of an item must be a number"):
        _lists.list_item(["a"], number)


def test_infinite_number() -> None:
    with pytest.raises(IndexError, match="the list has no item number"):
        _lists.list_item(["a"], float("inf"))


def test_not_a_list() -> None:
    for call in (
        lambda: _lists.list_item("abc", 1),
        lambda: _lists.list_set((1,), 1, 2),
        lambda: _lists.list_insert(None, 1, 2),
        lambda: _lists.list_remove({}, 1),
        lambda: _lists.list_append(3, 1),
        lambda: _lists.list_remove_value("a", "a"),
    ):
        with pytest.raises(TypeError, match="this is not a list"):
            call()
