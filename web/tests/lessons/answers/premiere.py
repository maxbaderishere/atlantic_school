"""Programs that send what the right blocks of the lesson "premiere" send."""


def marks(key):
    """The key at the start, the red mark at the riddle and the green one at the finish."""
    return f"mc.place(0, 0, 11, '{key}')\nmc.place(3, 0, 11, 'red_wool')\nmc.place(6, 0, 11, 'lime_wool')\n"


def game(key, win="", secret="gold_block", otherwise=True):
    """The adventure: the road and a condition on the key; ``win`` adds to the winning branch."""
    return (
        marks(key)
        + "x = 1\nfor _ in range(5):\n    mc.place(x, 0, 12, 'oak_planks')\n    x += 1\n"
        + f"if mc.get_block(0, 0, 11) == '{secret}':\n"
        + "    mc.place(3, 0, 11, 'glowstone')\n"
        + "    mc.message('Победа!')\n"
        + win
        + ("else:\n    mc.message('Подумай')\n" if otherwise else "")
    )


SOUND = "    mc.play_sound(3, 2, 11, 'block.note_block.harp', pitch=2)\n"

ANSWERS = {
    "fix": game("gold_block", SOUND),
    "change": game("stone", SOUND, secret="stone"),
}
