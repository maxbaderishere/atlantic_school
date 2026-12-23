"""Programs that send what the right blocks of the lesson "lantern" send."""

PILLAR = "mc.fill(6, 0, 0, 6, 2, 0, 'stone_bricks')\n"

LIGHT = "mc.place(6, 3, 0, 'glowstone')\n"
FLASH = LIGHT + "mc.wait(1)\nmc.place(6, 3, 0, 'blue_wool')\n"

ANSWERS = {
    "on": PILLAR + LIGHT,
    "off": PILLAR + FLASH,
    "time": PILLAR + FLASH + "mc.wait(1)\n",
}
