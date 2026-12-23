"""Programs that send what the right blocks of the lesson "first-blocks" send."""

HELLO = "mc.message('Привет!')\n"
STONE = "mc.place(0, 0, 0, 'stone')\n"

ANSWERS = {
    "hello": HELLO,
    "place": HELLO + STONE,
    "order": "mc.message('Сначала я')\n" + STONE + HELLO,
}
