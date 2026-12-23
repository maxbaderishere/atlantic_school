Надень на планету кольцо из `"gold_block"`: плоский круг на высоте центра, расстояние от 8 до 10. Между кольцом и планетой останется просвет.

Функция `distance` уже есть. Что передать в неё вместо `dy`?

:::hint
Кольцо плоское, поэтому `dy` равно 0. Отступы идут от −10 до 10. Кольцо и планету можно сложить в один список.
:::

:::hint
```python
import math


def distance(dx, dy, dz):
    return math.sqrt(
        dx * dx + dy * dy + dz * dz
    )


r = 6
side = range(-r, r + 1)
blocks = []
for dx in side:
    for dy in side:
        for dz in side:
            d = distance(dx, dy, dz)
            if r - 1 < d <= r:
                y = 12 + dy
                z = -30 + dz
                blocks.append([
                    dx, y, z,
                    "blue_concrete",
                ])

for dx in range(-10, 11):
    for dz in range(-10, 11):
        d = distance(dx, 0, dz)
        if 8 <= d <= 10:
            blocks.append([
                dx, 12, -30 + dz,
                "gold_block",
            ])
mc.place_many(blocks)
```
:::
