**Дано** Составь свою схему из одинаковых по длине строк. Используй три знака для фона, цветной фигуры и белого блика. Для примера подойдут сердечко или капля.

**Результат** Через `mc.place_many` выложи минимум пять блоков, включая хотя бы один блик из `white_wool`. Фон пропускай. Расположение выбери сам.

:::hint
Для фона используй `continue`, а для двух видов шерсти `if` и `elif`.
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
