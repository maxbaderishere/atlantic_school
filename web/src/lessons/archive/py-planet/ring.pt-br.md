Coloque um anel de `"gold_block"` no planeta: um círculo plano na altura do centro, com distância de 8 a 10. Entre o anel e o planeta sobra um espaço.

A função `distance` já existe. O que passar no lugar de `dy`?

:::hint
O anel é plano, então `dy` vale 0. Os afastamentos vão de −10 a 10. O anel e o planeta cabem na mesma lista.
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
