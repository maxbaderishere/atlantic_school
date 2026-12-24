**Dados**

Divida 20 tijolos igualmente entre três torres de `"bricks"`. Elas começam no chão em X = 0, 3 e 6 com Z = −8. Mostre o resto com `"gold_block"` a partir de X = 9 na mesma fileira.

**Resultado**

Três torres de altura 6 e dois blocos de ouro.

:::hint
Use `//` para a altura e `%` para a sobra. O Y no topo de cada torre é a altura menos um.
:::

:::hint
```python
bricks = 20
height = bricks // 3
left = bricks % 3
top = height - 1
mc.fill(
    0, 0, -8,
    0, top, -8, "bricks",
)
mc.fill(
    3, 0, -8,
    3, top, -8, "bricks",
)
mc.fill(
    6, 0, -8,
    6, top, -8, "bricks",
)
mc.fill(
    9, 0, -8,
    8 + left, 0, -8,
    "gold_block",
)
```
:::
