Шар — тот же круг, только с третьим отступом `dy`. Построй планету из `"blue_concrete"` радиусом 6 с центром (0, 12, −30).

Внутри она должна быть **пустой**: ставь блок, только если расстояние больше `r - 1` и не больше `r`. Напиши в чат, сколько блоков ушло.

:::hint
Три цикла друг в друге. Под корнем три слагаемых. Проверка: `r - 1 < d <= r`.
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
mc.place_many(blocks)
mc.message(len(blocks))
```
:::
