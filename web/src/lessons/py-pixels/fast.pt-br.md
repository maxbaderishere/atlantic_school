**Dados** O símbolo `#` indica `black_wool` e o ponto indica `lime_wool`. Canto inferior esquerdo em (0, 0, −12).

```python
picture = [
    "........",
    "..####..",
    ".##..##.",
    ".##..##.",
    "...##...",
    "........",
    "..####..",
    "...##...",
]
```

**Resultado** Prepare 64 blocos conforme o esquema. Chame `mc.place_many` uma vez para todo o desenho. Serão 20 blocos pretos e 44 verdes.

:::hint
Guarde registros `[x, y, -12, block]` na lista usando `append`. Envie a lista depois dos dois laços.
:::

:::hint
```python
picture = [
    "........",
    "..####..",
    ".##..##.",
    ".##..##.",
    "...##...",
    "........",
    "..####..",
    "...##...",
]
blocks = []
for row in range(len(picture)):
    line = picture[row]
    y = len(picture) - 1 - row
    for x in range(len(line)):
        if line[x] == "#":
            block = "black_wool"
        else:
            block = "lime_wool"
        pixel = [x, y, -12, block]
        blocks.append(pixel)
mc.place_many(blocks)
```
:::
