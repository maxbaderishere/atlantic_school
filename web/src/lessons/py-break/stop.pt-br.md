**Dados** Faça uma estrada de `stone` em X de 0 a 14, Y = −1 e Z = −4. Troque a pedra por `magma_block` em X = 9.

**Resultado** A partir de X = 0, leia o piso e coloque tochas `torch` sobre ele em Y = 0. Pare antes do magma com `break`. As tochas ficam em X de 0 a 8.

:::hint
Confira o bloco uma posição abaixo da tocha.
:::

:::hint
```python
mc.fill(0, 0, -4, 14, 0, -4, "air")
mc.fill(
    0, -1, -4, 14, -1, -4, "stone"
)
mc.place(9, -1, -4, "magma_block")
for x in range(15):
    road = mc.get_block(x, -1, -4)
    if road == "magma_block":
        break
    mc.place(x, 0, -4, "torch")
```
:::
