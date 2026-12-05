"""McConstructor's scripts run side by side: ``atlantic_school._scripts`` steps generators in turn.

The browser modules are faked as in ``test_pylib_client.py``; the clock is fake too, and
sleeping moves it on, so the tests do not wait.
"""

import sys
import types
from collections.abc import Iterator

import pytest


class FakeClock:
    """A clock that moves only when the scheduler sleeps."""

    def __init__(self) -> None:
        self.now = 100.0
        self.sleeps: list[float] = []

    def __call__(self) -> float:
        return self.now

    def sleep(self, seconds: float) -> None:
        self.sleeps.append(round(seconds, 6))
        self.now += seconds


@pytest.fixture
def scripts(monkeypatch: pytest.MonkeyPatch) -> Iterator[types.ModuleType]:
    """``atlantic_school._scripts`` imported against fake browser modules, with a fake clock as ``clock``."""
    js = types.ModuleType("js")
    js.Atomics = types.SimpleNamespace(wait=lambda *args: None)  # type: ignore[attr-defined]
    js.interruptState = object()  # type: ignore[attr-defined]
    js.mcToken = None  # type: ignore[attr-defined]
    js.XMLHttpRequest = object  # type: ignore[attr-defined]
    pyodide_js = types.ModuleType("pyodide_js")
    pyodide_js.checkInterrupt = lambda: None  # type: ignore[attr-defined]
    ffi = types.ModuleType("pyodide.ffi")
    ffi.JsException = type("JsException", (Exception,), {})  # type: ignore[attr-defined]
    fakes = {"js": js, "pyodide_js": pyodide_js, "pyodide": types.ModuleType("pyodide"), "pyodide.ffi": ffi}
    for name, module in fakes.items():
        monkeypatch.setitem(sys.modules, name, module)
    for name in [n for n in sys.modules if n in ("mc", "atlantic_school") or n.startswith(("mc.", "atlantic_school."))]:
        monkeypatch.delitem(sys.modules, name)

    from atlantic_school import _scripts

    clock = FakeClock()
    monkeypatch.setattr(_scripts, "_clock", clock)
    monkeypatch.setattr(_scripts, "_sleep", clock.sleep)
    _scripts.clock = clock  # type: ignore[attr-defined]
    yield _scripts
    for name in [n for n in sys.modules if n in ("mc", "atlantic_school") or n.startswith(("mc.", "atlantic_school."))]:
        del sys.modules[name]


def test_two_scripts_take_turns_step_by_step(scripts: types.ModuleType) -> None:
    log: list[str] = []

    def first() -> scripts.Script:  # type: ignore[name-defined]
        for n in range(3):
            log.append(f"a{n}")
            yield

    def second() -> scripts.Script:  # type: ignore[name-defined]
        for n in range(2):
            log.append(f"b{n}")
            yield

    scripts.run_scripts([first, second])

    assert log == ["a0", "b0", "a1", "b1", "a2"]


def test_a_forever_loop_does_not_hold_up_the_others(scripts: types.ModuleType) -> None:
    log: list[str] = []

    class Enough(Exception):
        pass

    def forever() -> scripts.Script:  # type: ignore[name-defined]
        while True:
            log.append("loop")
            if len(log) > 6:
                raise Enough
            yield

    def short() -> scripts.Script:  # type: ignore[name-defined]
        log.append("short")
        yield

    with pytest.raises(Enough):
        scripts.run_scripts([forever, short])

    assert log[:3] == ["loop", "short", "loop"]


def test_a_pause_lets_the_others_run_and_sleeps_when_all_pause(scripts: types.ModuleType) -> None:
    clock = scripts.clock
    log: list[tuple[str, float]] = []

    def slow() -> scripts.Script:  # type: ignore[name-defined]
        log.append(("slow starts", clock.now))
        yield from scripts.pause(1)
        log.append(("slow ends", clock.now))

    def fast() -> scripts.Script:  # type: ignore[name-defined]
        for n in range(2):
            log.append((f"fast {n}", clock.now))
            yield
        yield from scripts.pause(0.25)
        log.append(("fast ends", clock.now))

    scripts.run_scripts([slow, fast])

    assert log == [
        ("slow starts", 100.0),
        ("fast 0", 100.0),
        ("fast 1", 100.0),
        ("fast ends", 100.25),
        ("slow ends", 101.0),
    ]
    assert clock.sleeps == [0.25, 0.75]


def test_a_pause_of_zero_or_less_does_not_wait(scripts: types.ModuleType) -> None:
    def script() -> scripts.Script:  # type: ignore[name-defined]
        yield from scripts.pause(0)
        yield from scripts.pause(-2)

    scripts.run_scripts([script])

    assert scripts.clock.sleeps == []


def test_a_pause_that_is_not_a_number_names_its_argument(scripts: types.ModuleType) -> None:
    from atlantic_school.errors import WrongTypeError

    def script() -> scripts.Script:  # type: ignore[name-defined]
        yield from scripts.pause("soon")

    with pytest.raises(WrongTypeError) as error:
        scripts.run_scripts([script])

    assert (error.value.code, error.value.field) == ("not_a_number", "seconds")


def test_an_error_in_one_script_stops_them_all(scripts: types.ModuleType) -> None:
    log: list[str] = []

    def broken() -> scripts.Script:  # type: ignore[name-defined]
        yield
        raise ZeroDivisionError

    def other() -> scripts.Script:  # type: ignore[name-defined]
        for n in range(5):
            log.append(f"other {n}")
            yield

    with pytest.raises(ZeroDivisionError):
        scripts.run_scripts([broken, other])

    assert log == ["other 0"]


def test_scripts_are_hidden_from_the_student(scripts: types.ModuleType) -> None:
    import atlantic_school as mc

    assert scripts.__all__ == []
    assert "run_scripts" not in mc.__all__
