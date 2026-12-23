"""Programs that send what the right blocks of the lesson "rest" send."""

DING = (
    "mc.play_sound(2, 2, 8, 'block.note_block.harp', pitch=1)\n"
    "mc.wait(1)\n"
    "mc.play_sound(2, 2, 8, 'block.note_block.harp', pitch=2)\n"
)

ANSWERS = {
    "twice": DING + "mc.wait(2)\n" + DING,
}
