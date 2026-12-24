**Dados** Crie um esquema com linhas de mesmo tamanho. Use três símbolos para o fundo, a figura colorida e um brilho branco. Pode ser um coração ou uma gota.

**Resultado** Use `mc.place_many` para colocar pelo menos cinco blocos, incluindo pelo menos um brilho de `white_wool`. Pule o fundo. Escolha o local.

:::hint
Use `continue` para o fundo e `if` e `elif` para os dois tipos de lã.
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
