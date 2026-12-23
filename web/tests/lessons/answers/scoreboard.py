"""Programs that send what the right blocks of the lesson "scoreboard" send."""

ANSWERS = {
    "zero": "n = 0\nfor _ in range(3):\n    pass\nmc.message(n)\n",
    "count": "n = 0\nfor _ in range(3):\n    n += 1\n    mc.message(n)\n",
    "score": "n = 0\nfor _ in range(3):\n    n += 2\n    mc.message(n)\n",
}
