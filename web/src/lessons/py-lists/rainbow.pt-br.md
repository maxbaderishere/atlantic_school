**Dados** Lista de materiais na ordem `red_wool`, `yellow_wool`, `lime_wool`, `blue_wool`.

**Resultado** Em X = 0 e Z = −4, empilhe os itens da lista a partir de Y = 0. O bloco azul ficará em Y = 3.

:::hint
Use o índice da cor como altura.
:::

:::hint
```python
colors = [
    "red_wool",
    "yellow_wool",
    "lime_wool",
    "blue_wool",
]
for y in range(len(colors)):
    mc.place(0, y, -4, colors[y])
```
:::
