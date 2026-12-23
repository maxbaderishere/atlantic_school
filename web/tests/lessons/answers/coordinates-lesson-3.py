"""Programs that send what the right blocks of the lesson "coordinates-lesson-3" send."""

FLOOR = "mc.fill(0, -1, 0, 4, -1, 4, 'oak_planks')\n"
WALLS = (
    "mc.fill(0, 0, 0, 4, 3, 0, 'stone')\n"
    "mc.fill(0, 0, 4, 4, 3, 4, 'stone')\n"
    "mc.fill(0, 0, 1, 0, 3, 3, 'stone')\n"
    "mc.fill(4, 0, 1, 4, 3, 3, 'stone')\n"
)
ROOF = FLOOR + WALLS + "mc.fill(0, 4, 0, 4, 4, 4, 'oak_planks')\n" + "mc.fill(2, 0, 0, 2, 1, 0, 'air')\n"

ANSWERS = {
    "build-a-house-2": FLOOR,
    "build-a-house-3": FLOOR + WALLS,
    "roof": ROOF,
    "windows": ROOF + "mc.place(1, 1, 0, 'glass')\nmc.place(3, 1, 0, 'glass')\n",
}
