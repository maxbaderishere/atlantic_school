**Дано** Знак `#` обозначает `black_wool`, точка обозначает `lime_wool`. Левый нижний угол (0, 0, −12).

```python
picture = [
    "........",
    "..####..",
    ".##..##.",
    ".##..##.",
    "...##...",
    "........",
    "..####..",
    "...##...",
]
```

**Результат** Подготовь 64 блока по схеме. Вызови `mc.place_many` один раз для всего рисунка. Выйдет 20 чёрных и 44 зелёных блока.

:::hint
Собирай в список записи `[x, y, -12, block]` через `append`. Отправь список после двух циклов.
:::

:::hint
```python
picture = [
    "........",
    "..####..",
    ".##..##.",
    ".##..##.",
    "...##...",
    "........",
    "..####..",
    "...##...",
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
