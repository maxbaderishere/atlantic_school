"""Programs that send what the right blocks of the lesson "adventure" send."""


def marks(key):
    """The key at the start, the red mark at the riddle and the green one at the finish."""
    return f"mc.place(0, 0, 11, '{key}')\nmc.place(3, 0, 11, 'red_wool')\nmc.place(6, 0, 11, 'lime_wool')\n"


ANSWERS = {
    "marks": marks("stone"),
}
