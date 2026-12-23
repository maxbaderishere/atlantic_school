"""Programs that send what the right blocks of the lesson "orchestra" send."""

LOW = "mc.play_sound(6, 2, 0, 'block.note_block.harp', pitch=1)\n"
HIGH = "mc.play_sound(6, 2, 0, 'block.note_block.harp', pitch=2)\n"
PAIR = LOW + "mc.wait(1)\n" + HIGH + "mc.wait(2)\n"

ANSWERS = {
    "tone": HIGH,
    "pair": PAIR,
    "concert": "for _ in range(3):\n" + "".join(f"    {line}\n" for line in PAIR.splitlines()),
}
