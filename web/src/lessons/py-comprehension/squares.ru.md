Создай список высот 1, 4, 9, 16, 25 — это 1·1, 2·2, 3·3 и так далее. Не печатай числа сам: собери список одной строчкой из `range(1, 6)`.

Построй башни из `"copper_block"` на X от 1 до 5, Z = −12.

:::hint
`[n * n for n in range(1, 6)]`. Номера в списке идут с нуля, а башни начинаются с X = 1.
:::

:::hint
```python
heights = [
    n * n for n in range(1, 6)
]
for i in range(len(heights)):
    top = heights[i] - 1
    mc.fill(
        i + 1, 0, -12,
        i + 1, top, -12,
        "copper_block",
    )
```
:::
