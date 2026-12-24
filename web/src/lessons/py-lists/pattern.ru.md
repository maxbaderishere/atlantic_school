**Дано** Список материалов в порядке `red_wool`, `yellow_wool`, `lime_wool`, `blue_wool`.

**Результат** Выложи по X ряд длиной 12 на Y = 0, Z = −12. Начало выбери сам. Повтори цвета по кругу трижды.

:::hint
Остаток от деления номера шага на длину списка даёт индекс очередного цвета.
:::

:::hint
```python
colors = [
    "red_wool",
    "yellow_wool",
    "lime_wool",
    "blue_wool",
]
for x in range(12):
    n = x % len(colors)
    mc.place(x, 0, -12, colors[n])
```
:::
