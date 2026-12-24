"""Runs the programs of the lessons against the real ``mc`` module and a world in memory.

Used by lesson-checks.test.ts: reads JSON from stdin and prints JSON to stdout.

Input:
    programs: each with ``files`` (file name -> code, ``main.py`` runs) or ``answer``
        ("<lesson>/<task>", a program of answers/<lesson>.py), and optionally ``world``
        ({"blocks": [[x, y, z, id]], "level", "inventory", "positions", "typed"}) and ``seed`` of ``random``.

Output:
    results: for each program {"commands": [...], "error": null or str}; the commands are
        those the server carried out, as the worker reports them (atlantic_school._journal).

Run as ``python -I run_lessons.py <repository root>``; needs Python 3.14 and nothing
beyond the standard library.
"""

import json
import runpy
import sys
from pathlib import Path
from typing import Any

HERE = Path(__file__).resolve().parent


def answers() -> dict[str, str]:
    """The programs of answers/<lesson>.py by "<lesson>/<task>"."""
    return {
        f"{path.stem}/{task}": code
        for path in sorted(HERE.glob("answers/*.py"))
        for task, code in runpy.run_path(str(path))["ANSWERS"].items()
    }


def main() -> None:
    root = Path(sys.argv[1])
    sys.path[:0] = [str(root), str(root / "pylib")]
    job = json.loads(sys.stdin.buffer.read())

    from web.tests.core.constructor.run_program import FakeClock, fake_browser

    fake_browser()

    import atlantic_school as mc
    from atlantic_school import _journal, _scripts
    from atlantic_school._legacy import alias_mc

    from tests.student_world import StudentWorld, run_program

    alias_mc()
    mc.waits = []  # type: ignore[attr-defined]  # run_program counts the pauses here
    solved = answers()

    results: list[dict[str, Any]] = []
    for program in job["programs"]:
        clock = FakeClock()
        _scripts._clock = clock
        _scripts._sleep = clock.sleep
        _journal.clear()
        error = None
        try:
            files = program.get("files") or {"main.py": solved[program["answer"]]}
            given = program.get("world", {})
            world = StudentWorld(
                blocks={(x, y, z): block for x, y, z, block in given.get("blocks", [])},
                level=given.get("level", 0),
                inventory=given.get("inventory"),
                typed=given.get("typed", ["5"]),
                **({"positions": given["positions"]} if "positions" in given else {}),
            )
            run_program(files, mc, world, program.get("seed", 1))
        except Exception as exc:  # noqa: BLE001 - a program may raise anything
            error = f"{type(exc).__name__}: {exc}"
        results.append({"commands": json.loads(_journal.dump()), "error": error})
    sys.stdout.buffer.write(json.dumps({"results": results}, ensure_ascii=False).encode("utf-8"))


if __name__ == "__main__":
    main()
