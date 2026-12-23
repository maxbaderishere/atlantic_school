"""Programs that send what the right blocks of the lesson "golden-key" send."""


def key(block):
    """The first command: the key the player chooses."""
    return f"mc.place(-3, 0, 4, '{block}')\n"


def check(block):
    """The lamp turns on only for the golden key."""
    return (
        key(block)
        + "mc.place(-3, 1, 6, 'blue_wool')\n"
        + "if mc.get_block(-3, 0, 4) == 'gold_block':\n"
        + "    mc.place(-3, 1, 6, 'glowstone')\n"
    )


ANSWERS = {
    "check": check("stone"),
    "test": check("gold_block"),
}
