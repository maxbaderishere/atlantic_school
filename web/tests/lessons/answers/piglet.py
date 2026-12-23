"""Programs that send what the right blocks of the lesson "piglet" send."""

SPAWN = "pip = mc.spawn_entity(0, 0, 8, 'pig')\n"
NAME = "pip.set_name('Пип')\n"
REMOVE = "pip.remove()\n"

ANSWERS = {
    "spawn": SPAWN + "mc.wait(5)\n" + REMOVE,
    "name": SPAWN + NAME + "mc.wait(5)\n" + REMOVE,
    "glow": SPAWN + NAME + "pip.glow(True)\nmc.wait(5)\n" + REMOVE,
}
