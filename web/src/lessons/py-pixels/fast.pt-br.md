O retrato apareceu bloco por bloco: foram 64 comandos. Faça com que ele surja de uma vez.

Junte os blocos na lista `blocks` e mande com `place_many` bem no fim. Quebre o quadro antigo para ver a diferença.

:::hint
No lugar de `mc.place(...)`, monte um pixel como lista: `pixel = [x, y, -12, block]`. Depois, `blocks.append(pixel)`.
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
