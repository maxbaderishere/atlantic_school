O método `append` coloca um valor no fim da lista.

Comece com a lista vazia `found = []`. Percorra a coluna de baixo para cima, Y de 0 a 3, e guarde em `found` o nome de cada bloco. Depois construa uma cópia em X = 3.

:::hint
Um laço recolhe: `found.append(block)`. Outro laço, depois dele, constrói com `found`.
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

found = []
for y in range(4):
    block = mc.get_block(0, y, -4)
    found.append(block)
print(found)

for y in range(len(found)):
    mc.place(3, y, -4, found[y])
```
:::
