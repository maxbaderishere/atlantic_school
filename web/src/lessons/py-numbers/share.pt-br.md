Há 20 tijolos para 3 torres iguais. Descubra a altura `height` e a sobra `left`.

Pode apagar o programa antigo. Construa as torres de `"bricks"` em X = 0, 3 e 6, Z = −8. Coloque a sobra ao lado, em ouro, a partir de X = 9.

:::hint
A altura é `bricks // 3` e a sobra é `bricks % 3`. O tijolo de cima fica em `height - 1`: contamos do zero outra vez.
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
