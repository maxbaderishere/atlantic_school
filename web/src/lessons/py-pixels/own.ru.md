Нарисуй свою: сердце, меч, букву имени, флаг. Начни на клетчатой бумаге.

Используй не меньше **трёх** символов. Пустое место оставь пустым: для него блок не добавляй. Ряды должны быть одной длины.

:::hint
Третий символ — ещё одна ветка `elif`. Для пустого места подойдёт `continue`. Для примера — сердце.
:::

:::hint
```python
picture = [
    ".rr.rr.",
    "rwrrrrr",
    "rrrrrrr",
    ".rrrrr.",
    "..rrr..",
    "...r...",
]
blocks = []
for row in range(len(picture)):
    line = picture[row]
    y = len(picture) - 1 - row
    for x in range(len(line)):
        if line[x] == "r":
            block = "red_wool"
        elif line[x] == "w":
            block = "white_wool"
        else:
            continue
        pixel = [x, y, -20, block]
        blocks.append(pixel)
mc.place_many(blocks)
```
:::
