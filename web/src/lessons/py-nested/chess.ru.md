**Дано** Пол на X = 0…7, Z от −12 до −5, Y = −1. Для чётной суммы X и Z возьми `white_concrete`, для нечётной `black_concrete`.

**Результат** Выложи двумя циклами шахматную доску 8 × 8. Получится по 32 клетки каждого цвета.

:::hint
У соседей разная чётность `(x + z) % 2`.
:::

:::hint
```python
for x in range(8):
    for z in range(-12, -4):
        if (x + z) % 2 == 0:
            color = "white_concrete"
        else:
            color = "black_concrete"
        mc.place(x, -1, z, color)
```
:::
