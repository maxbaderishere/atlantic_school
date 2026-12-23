"""Programs that send what the right blocks of the lesson "path" send."""

PATH = "x = 0\nfor _ in range(5):\n    mc.place(x, 0, -3, 'oak_planks')\n    x += 1\n"

ANSWERS = {
    "same": "x = 0\nfor _ in range(5):\n    mc.place(0, 0, -3, 'oak_planks')\n    x += 1\n",
    "path": PATH,
    "end": PATH + "mc.message(x)\n",
}
