Desenhe o seu: um coração, uma espada, a letra do nome, uma bandeira. Comece no papel quadriculado.

Use pelo menos **três** símbolos. Deixe o espaço vazio sem bloco nenhum. Todas as linhas precisam ter o mesmo tamanho.

:::hint
O terceiro símbolo é mais um `elif`. Para o espaço vazio, use `continue`. Aqui está um coração como exemplo.
:::

:::hint
```python
picture = [
    ".rr.rr.",
    "rwrrrrr",
    "rrrrrrr",
    ".rrrrr.",
    "..rrr..",
    "...r...",
]
blocks = []
for row in range(len(picture)):
    line = picture[row]
    y = len(picture) - 1 - row
    for x in range(len(line)):
        if line[x] == "r":
            block = "red_wool"
        elif line[x] == "w":
            block = "white_wool"
        else:
            continue
        pixel = [x, y, -20, block]
        blocks.append(pixel)
mc.place_many(blocks)
```
:::
