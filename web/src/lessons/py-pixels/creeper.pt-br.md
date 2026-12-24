**Dados** O símbolo `#` indica `black_wool` e o ponto indica `lime_wool`. Canto inferior esquerdo em (0, 0, −12).

```python
picture = [
    "........",
    "........",
    ".##..##.",
    ".##..##.",
    "...##...",
    "..####..",
    "..####..",
    "..#..#..",
]
```

**Resultado** Faça um retrato de 8 × 8 com `mc.place` conforme o esquema. Duas linhas verdes no topo. São 20 posições pretas e 44 verdes.

:::hint
A linha 0 fica na altura 7 e a linha 7 na altura 0. Escolha a cor de cada símbolo.
:::

:::hint
```python
picture = [
    "........",
    "........",
    ".##..##.",
    ".##..##.",
    "...##...",
    "..####..",
    "..####..",
    "..#..#..",
]
for row in range(len(picture)):
    line = picture[row]
    y = len(picture) - 1 - row
    for x in range(len(line)):
        if line[x] == "#":
            block = "black_wool"
        else:
            block = "lime_wool"
        mc.place(x, y, -12, block)
```
:::
