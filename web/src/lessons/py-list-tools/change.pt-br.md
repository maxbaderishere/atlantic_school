O cliente mudou de ideia:

- tirar a dinamite `"tnt"`, se houver;
- pôr um bloco de ouro em **primeiro**;
- acrescentar vidro no fim.

Mude a lista com comandos, sem mexer no texto. Construa a fila com a lista nova. Apague a fila antiga antes: a dinamite pode ter ficado lá.

:::hint
Se você tirar algo que não existe, `remove` para o programa. Por isso pergunte antes: `if "tnt" in blocks`.
:::

:::hint
```python
order = "stone glass tnt bricks"
blocks = order.split()
if "tnt" in blocks:
    blocks.remove("tnt")
blocks.insert(0, "gold_block")
blocks.append("glass")

mc.fill(0, 0, -4, 9, 0, -4, "air")
for x in range(len(blocks)):
    mc.place(x, 0, -4, blocks[x])
```
:::
