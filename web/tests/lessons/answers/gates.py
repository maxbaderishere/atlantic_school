"""Programs that send what the right blocks of the lesson "gates" send."""


def key(block):
    """The first command: the key the player chooses."""
    return f"mc.place(-3, 0, 4, '{block}')\n"


def gate(block):
    """A wall of bricks that opens for the golden key."""
    return (
        key(block)
        + "mc.fill(-4, 0, 6, -2, 2, 6, 'bricks')\n"
        + "if mc.get_block(-3, 0, 4) == 'gold_block':\n"
        + "    mc.fill(-3, 0, 6, -3, 1, 6, 'air')\n"
        + "    mc.message('Добро пожаловать!')\n"
        + "else:\n"
        + "    mc.message('Ищи жёлтый ключ')\n"
    )


ANSWERS = {
    "unlock": gate("gold_block"),
    "lock": gate("stone"),
}
