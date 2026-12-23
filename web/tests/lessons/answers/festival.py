"""Programs that send what the right blocks of the lesson "festival" send."""

PILLAR = "mc.fill(6, 0, 0, 6, 2, 0, 'stone_bricks')\n"

ROUND = (
    "    mc.play_sound(6, 2, 0, 'block.note_block.harp', pitch=1)\n"
    "    mc.place(6, 3, 0, 'glowstone')\n"
    "    mc.wait(1)\n"
    "    mc.place(6, 3, 0, 'blue_wool')\n"
    "    mc.wait(1)\n"
)
OPEN = "mc.message('Город открыт!')\n"

ANSWERS = {
    "music": PILLAR + "for _ in range(2):\n" + ROUND,
    "chat": PILLAR + "for _ in range(2):\n" + ROUND + OPEN,
    "show": PILLAR + "for _ in range(3):\n" + ROUND + OPEN,
}
