Construa um círculo de raio 6 com `"smooth_stone"` em Y = −1. O centro é (0, −1, −30).

Use `dx` e `dz` como a distância do centro para cada lado, de −6 a 6. Junte os blocos em uma lista e mande com um comando só.

:::hint
Os afastamentos vêm de `range(-r, r + 1)`. A distância é `math.sqrt(dx * dx + dz * dz)`. O bloco fica em `dx` e `-30 + dz`.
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
