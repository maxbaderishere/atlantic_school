Построй картину на Z = −12: точка `.` — зелёная шерсть `"lime_wool"`, решётка `#` — чёрная `"black_wool"`.

Снаружи цикл по рядам, внутри — по символам. Для каждого ряда посчитай высоту: ряд 0 стоит на Y = 7, ряд 7 — на Y = 0.

:::hint
`y = len(picture) - 1 - row`. Проверь для ряда 0: 8 − 1 − 0 = 7.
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
for row in range(len(picture)):
    line = picture[row]
    y = len(picture) - 1 - row
    for x in range(len(line)):
        if line[x] == "#":
            block = "black_wool"
        else:
            block = "lime_wool"
        mc.place(x, y, -12, block)
```
:::
