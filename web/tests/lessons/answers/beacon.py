"""Programs that send what the right blocks of the lesson "beacon" send."""

PILLAR = "mc.fill(6, 0, 0, 6, 2, 0, 'stone_bricks')\n"

FLASH = (
    "    mc.place(6, 3, 0, 'glowstone')\n    mc.wait(1)\n    mc.place(6, 3, 0, 'blue_wool')\n    mc.wait(1)\n"
)

ANSWERS = {
    "repeat": PILLAR + "for _ in range(3):\n" + FLASH,
    "code": PILLAR + "for _ in range(4):\n" + FLASH,
}
