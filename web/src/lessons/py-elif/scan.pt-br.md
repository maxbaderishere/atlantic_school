O detector lê o bloco no ponto (3, 0, −4) e calcula os pontos. O carvão `"coal_ore"` ele já conhece: 1 ponto.

Ensine o ferro `"iron_ore"`, 3 pontos, e o diamante `"diamond_ore"`, 10 pontos. O resto vale 0. Coloque cada minério com a mão e teste.

:::hint
Coloque dois `elif` entre o `if` e o `else`. Cada um com o seu valor de `points`.
:::

:::hint
```python
mc.fill(6, 0, -4, 6, 9, -4, "air")
ore = mc.get_block(3, 0, -4)
if ore == "coal_ore":
    points = 1
elif ore == "iron_ore":
    points = 3
elif ore == "diamond_ore":
    points = 10
else:
    points = 0
mc.message(points)
```
:::
