"""Programs that send what the right blocks of the lesson "delivery" send."""

SPAWN = "pip = mc.spawn_entity(0, 0, 8, 'pig')\n"
NAME = "pip.set_name('Пип')\n"
REMOVE = "pip.remove()\n"

STOP = "pip.move_to(2, 0, 8, wait=True)\nmc.wait(2)\n"
MAIL = "pip.move_to(6, 0, 8, wait=True)\n"
DONE = "mc.message('Доставлено!')\n"
END = "mc.wait(3)\n" + REMOVE

ANSWERS = {
    "move": SPAWN + NAME + MAIL + END,
    "arrive": SPAWN + NAME + MAIL + DONE + END,
    "stop": SPAWN + NAME + STOP + MAIL + DONE + END,
}
