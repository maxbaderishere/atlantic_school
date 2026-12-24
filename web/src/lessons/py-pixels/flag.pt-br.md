**Dados** Esquema `["bbb", "www"]`. A letra `b` indica `blue_wool` e `w` indica `white_wool`. Canto inferior esquerdo em (0, 0, −9).

**Resultado** Construa um retângulo de 3 × 2, azul em cima e branco embaixo.

:::hint
Use `if` dentro do laço para escolher a cor.
:::

:::hint
```python
flag = ["bbb", "www"]
for row in range(2):
    y = 1 - row
    for x in range(3):
        if flag[row][x] == "b":
            color = "blue_wool"
        else:
            color = "white_wool"
        mc.place(x, y, -9, color)
```
:::
