O programa faz uma estrada de X = 0 a X = 14. Em algum ponto há magma, `"magma_block"`.

Ande pela estrada e coloque tochas `"torch"` em Y = 0. Se encontrar magma no chão, saia do laço sem colocar a tocha.

:::hint
A estrada fica em Y = −1. Olhe o bloco primeiro e decida depois. Se a tocha vier antes da condição, ela vai parar no magma.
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
    mc.place(x, 0, -4, "torch")
```
:::
