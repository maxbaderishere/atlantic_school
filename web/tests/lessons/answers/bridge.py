"""Programs that send what the right blocks of the lesson "bridge" send."""


def bridge(length):
    """A deck of ``length`` rows with a rail of logs on both sides."""
    return (
        f"x = 0\nfor _ in range({length}):\n"
        "    mc.fill(x, 0, -8, x, 0, -6, 'oak_planks')\n"
        "    mc.place(x, 1, -8, 'oak_log')\n"
        "    mc.place(x, 1, -6, 'oak_log')\n"
        "    x += 1\n"
    )


ANSWERS = {
    "rails": bridge(5),
    "length": bridge(7),
}
