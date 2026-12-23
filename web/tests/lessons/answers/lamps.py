"""Programs that send what the right blocks of the lesson "lamps" send."""


def row(count, lit):
    """Posts two blocks apart, with a lamp on each when ``lit``."""
    lamp = "    mc.place(x, 1, -4, 'glowstone')\n" if lit else ""
    return f"x = 0\nfor _ in range({count}):\n    mc.place(x, 0, -4, 'oak_log')\n{lamp}    x += 2\n"


ANSWERS = {
    "step": row(4, False),
    "light": row(4, True),
    "extend": row(5, True),
}
