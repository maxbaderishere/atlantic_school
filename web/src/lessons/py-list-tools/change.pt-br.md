**Dados** Pedido em texto `"stone glass tnt bricks"`.

**Resultado** Mantenha o texto original. Na lista, retire `tnt`, insira `gold_block` no início e acrescente `glass` no fim. Coloque os cinco blocos nessa ordem ao longo de X em Y = 0 e Z = −4. Escolha o início.

:::hint
Combine `remove`, `insert` e `append`.
:::

:::hint
```python
order = "stone glass tnt bricks"
blocks = order.split()
if "tnt" in blocks:
    blocks.remove("tnt")
blocks.insert(0, "gold_block")
blocks.append("glass")
for x in range(len(blocks)):
    mc.place(x, 0, -4, blocks[x])
```
:::
