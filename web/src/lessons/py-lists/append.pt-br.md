**Dados** Em X = 0 e Z = −4, empilhe `red_wool`, `yellow_wool`, `lime_wool` e `blue_wool` a partir de Y = 0.

**Resultado** Leia os quatro blocos de baixo para cima com `mc.get_block` e guarde em uma lista vazia com `append`. Faça uma cópia em X = 3 e Z = −4.

:::hint
Use três laços. Construa o modelo, leia os blocos e faça a cópia.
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
