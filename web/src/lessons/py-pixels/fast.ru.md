Портрет появлялся по одному блоку: 64 команды. Сделай так, чтобы он возник сразу.

Собирай блоки в список `blocks` и отправь его командой `place_many` в самом конце. Старую картину сломай, чтобы увидеть разницу.

:::hint
Вместо `mc.place(...)` собери один пиксель списком: `pixel = [x, y, -12, block]`. Потом `blocks.append(pixel)`.
:::

:::hint
```python
picture = [
    "........",
    "........",
    ".##..##.",
    ".##..##.",
    "...##...",
    "..####..",
    "..####..",
    "..#..#..",
]
blocks = []
for row in range(len(picture)):
    line = picture[row]
    y = len(picture) - 1 - row
    for x in range(len(line)):
        if line[x] == "#":
            block = "black_wool"
        else:
            block = "lime_wool"
        pixel = [x, y, -12, block]
        blocks.append(pixel)
mc.place_many(blocks)
```
:::
