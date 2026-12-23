"""Programs that send what the right blocks of the lesson "scanner" send."""


def scan(key):
    """Put the key and say what the scanner reads there."""
    return f"mc.place(-3, 0, 4, '{key}')\nmc.message(mc.get_block(-3, 0, 4))\n"


ANSWERS = {
    "read": scan("stone"),
    "gold": scan("gold_block"),
    "secret": scan("glass"),
}
