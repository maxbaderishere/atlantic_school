"""Programs that send what the right blocks of the lesson "guard" send."""


def key(block):
    """The first command: the key the player chooses."""
    return f"mc.place(-3, 0, 4, '{block}')\n"


def guard(block, otherwise=""):
    """The guard greets the golden key; ``otherwise`` is what the "else" branch does."""
    return (
        key(block)
        + "mc.place(-3, 1, 6, 'blue_wool')\n"
        + "if mc.get_block(-3, 0, 4) == 'gold_block':\n"
        + "    mc.place(-3, 1, 6, 'glowstone')\n"
        + "    mc.message('Добро пожаловать!')\n"
        + otherwise
    )


HINT = "else:\n    mc.message('Ищи жёлтый ключ')\n"

ANSWERS = {
    "welcome": guard("gold_block"),
    "else": guard("stone", HINT),
    "trial": guard("gold_block", HINT),
}
