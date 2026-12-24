**Dados** Estrada de `stone` em X de 0 a 14, Y = −1 e Z = −4. Troque a pedra por `glass` em X = 3 e 6 e por `magma_block` em X = 9.

**Resultado** Faça a estrada e leia a partir de X = 0. Ponha `torch` em Y = 0 sobre pedra, pulando o vidro. Pare no magma. As tochas ficam em X = 0, 1, 2, 4, 5, 7 e 8.

:::hint
Use `break` para magma e `continue` para vidro.
:::

:::hint
```python
mc.fill(0, 0, -4, 14, 0, -4, "air")
mc.fill(
    0, -1, -4,
    14, -1, -4, "stone",
)
mc.place(3, -1, -4, "glass")
mc.place(6, -1, -4, "glass")
mc.place(9, -1, -4, "magma_block")

for x in range(15):
    road = mc.get_block(x, -1, -4)
    if road == "magma_block":
        break
    if road == "glass":
        continue
    mc.place(x, 0, -4, "torch")
```
:::
