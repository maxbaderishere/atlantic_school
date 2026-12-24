**Дано** Высоты башен `[5, 2, 7, 1, 4]`. Начало на (0, 0, −8), башни идут вдоль X.

**Результат** Через `sorted` построй башни по росту 1, 2, 4, 5, 7. В чат выведи максимум `7`. Материал выбери сам.

:::hint
Высота последнего блока на единицу меньше числа блоков.
:::

:::hint
```python
heights = [5, 2, 7, 1, 4]
ordered = sorted(heights)
for x in range(len(ordered)):
    top = ordered[x] - 1
    mc.fill(
        x, 0, -8,
        x, top, -8, "bricks"
    )
mc.message(max(heights))
```
:::
