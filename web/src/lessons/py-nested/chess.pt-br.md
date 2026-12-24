**Dados** Piso em X de 0 a 7, Z de −12 a −5 e Y = −1. Para soma par de X e Z, use `white_concrete`. Para ímpar, `black_concrete`.

**Resultado** Faça um tabuleiro de 8 × 8 com dois laços. Serão 32 casas de cada cor.

:::hint
Casas vizinhas têm valores diferentes de `(x + z) % 2`.
:::

:::hint
```python
for x in range(8):
    for z in range(-12, -4):
        if (x + z) % 2 == 0:
            color = "white_concrete"
        else:
            color = "black_concrete"
        mc.place(x, -1, z, color)
```
:::
