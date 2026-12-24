**Дано** Площадка на Y = −1, X от 0 до 5, Z от −12 до −7.

**Результат** Двумя циклами и `mc.place` выложи квадрат 6 × 6 из `white_concrete`.

:::hint
Для Z бери `range(-12, -6)`. Команда внутри обоих циклов.
:::

:::hint
```python
for x in range(6):
    for z in range(-12, -6):
        mc.place(
            x, -1, z,
            "white_concrete",
        )
```
:::
