**Dados** Torres de `copper_block` começam em Y = 0 e Z = −8. A primeira fica em X = 0 e tem altura 1. O passo em X é 2.

**Resultado** Dobre a altura em `while` sem passar de 16. As alturas serão 1, 2, 4, 8 e 16.

:::hint
`height *= 2` dobra a altura. O topo fica em `height - 1`.
:::

:::hint
```python
x = 0
height = 1
while height <= 16:
    mc.fill(
        x, 0, -8,
        x, height - 1, -8,
        "copper_block",
    )
    height *= 2
    x += 2
```
:::
