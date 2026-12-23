Построй круг радиусом 6 из `"smooth_stone"` на Y = −1. Центр — (0, −1, −30).

Пусть `dx` и `dz` — отступы от центра, они идут от −6 до 6. Собери блоки в список и отправь одной командой.

:::hint
Отступы даёт `range(-r, r + 1)`. Расстояние: `math.sqrt(dx * dx + dz * dz)`. Блок стоит на `dx` и `-30 + dz`.
:::

:::hint
```python
import math

r = 6
blocks = []
for dx in range(-r, r + 1):
    for dz in range(-r, r + 1):
        d = math.sqrt(dx*dx + dz*dz)
        if d <= r:
            blocks.append([
                dx, -1, -30 + dz,
                "smooth_stone",
            ])
mc.place_many(blocks)
```
:::
