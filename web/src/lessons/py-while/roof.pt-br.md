**Dados** Em X = 0 e Z = −4, preencha as alturas de 0 a 20 com `air`. Faça uma torre de `bricks` de Y = 0 até 6.

**Resultado** De baixo para cima, busque o primeiro `air` com `mc.get_block` e `while`. Coloque `gold_block` ali. Para essa torre, será Y = 7.

:::hint
Leia o primeiro bloco antes do laço. Depois de subir, leia o novo bloco.
:::

:::hint
```python
mc.fill(0, 0, -4, 0, 20, -4, "air")
mc.fill(
    0, 0, -4,
    0, 6, -4, "bricks",
)

y = 0
block = mc.get_block(0, y, -4)
while block != "air":
    y += 1
    block = mc.get_block(0, y, -4)
mc.place(0, y, -4, "gold_block")
```
:::
