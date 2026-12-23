"""Programs that send what the right blocks of the lesson "route" send."""


def marks(key):
    """The key at the start, the red mark at the riddle and the green one at the finish."""
    return f"mc.place(0, 0, 11, '{key}')\nmc.place(3, 0, 11, 'red_wool')\nmc.place(6, 0, 11, 'lime_wool')\n"


ANSWERS = {
    "start": marks("stone") + "x = 1\nmc.place(x, 0, 12, 'oak_planks')\n",
    "loop": marks("stone") + "x = 1\nfor _ in range(5):\n    mc.place(x, 0, 12, 'oak_planks')\n    x += 1\n",
}
