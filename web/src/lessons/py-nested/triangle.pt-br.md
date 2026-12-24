**Dados** Em Z = −23, faça cinco linhas de `blue_wool`. Na altura Y, a largura é `5 - y`. Cada linha começa em X = 0.

**Resultado** Construa a vela com laços aninhados. De Y = 0 para cima, os comprimentos são 5, 4, 3, 2 e 1.

:::hint
O limite do laço interno depende da altura.
:::

:::hint
```python
wool = "blue_wool"
for y in range(5):
    for x in range(5 - y):
        mc.place(x, y, -23, wool)
```
:::
