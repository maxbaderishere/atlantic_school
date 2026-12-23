"""Programs that send what the right blocks of the lesson "tour" send."""

SPAWN = "pip = mc.spawn_entity(0, 0, 8, 'pig')\n"
NAME = "pip.set_name('Пип')\n"
REMOVE = "pip.remove()\n"

DING = (
    "mc.play_sound(2, 2, 8, 'block.note_block.harp', pitch=1)\n"
    "mc.wait(1)\n"
    "mc.play_sound(2, 2, 8, 'block.note_block.harp', pitch=2)\n"
)


def stop(x, place):
    """One stop of the tour: walk there, name the place, ring and wait."""
    return f"pip.move_to({x}, 0, 8, wait=True)\nmc.message('{place}')\n" + DING + "mc.wait(3)\n"


FIRST = stop(2, "Фонтан")
BOTH = FIRST + stop(6, "Маяк")

ANSWERS = {
    "first": SPAWN + NAME + FIRST + REMOVE,
    "second": SPAWN + NAME + BOTH + REMOVE,
    "guest": SPAWN + NAME + BOTH + REMOVE,
}
