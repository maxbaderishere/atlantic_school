"""Old IDE projects import the package as ``mc`` (``import mc``, ``from mc.world import place``).

Only the browser worker calls ``alias_mc``, once after the package is unpacked. The PyPI package
never calls it: there the student writes ``import atlantic_school as mc`` himself.
"""

import sys

__all__: list[str] = []

_PACKAGE = "atlantic_school"


def alias_mc() -> None:
    """Make every loaded module of ``atlantic_school`` also importable as ``mc...``. Safe to repeat."""
    import atlantic_school  # noqa: F401
    import atlantic_school._report  # noqa: F401
    import atlantic_school._scripts  # noqa: F401

    for name, module in list(sys.modules.items()):
        if name == _PACKAGE or name.startswith(_PACKAGE + "."):
            sys.modules["mc" + name[len(_PACKAGE):]] = module
