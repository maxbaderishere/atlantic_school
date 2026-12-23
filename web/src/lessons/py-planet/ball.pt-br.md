A esfera é o mesmo círculo com um terceiro afastamento, `dy`. Construa um planeta de `"blue_concrete"` com raio 6 e centro (0, 12, −30).

Por dentro ele deve ser **vazio**: coloque o bloco só se a distância for maior que `r - 1` e não passar de `r`. Escreva no chat quantos blocos foram usados.

:::hint
São três laços, um dentro do outro. Na raiz entram três partes. A condição é `r - 1 < d <= r`.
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
