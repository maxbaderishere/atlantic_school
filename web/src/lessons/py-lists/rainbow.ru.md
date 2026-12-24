**Дано** Список материалов в порядке `red_wool`, `yellow_wool`, `lime_wool`, `blue_wool`.

**Результат** На X = 0, Z = −4 сложи столб из списка, снизу вверх от Y = 0. Синий блок окажется на Y = 3.

:::hint
Возьми индекс цвета как высоту.
:::

:::hint
```python
colors = [
    "red_wool",
    "yellow_wool",
    "lime_wool",
    "blue_wool",
]
for y in range(len(colors)):
    mc.place(0, y, -4, colors[y])
```
:::
