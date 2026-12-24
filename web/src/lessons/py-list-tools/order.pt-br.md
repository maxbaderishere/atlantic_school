**Dados** Pedido em texto `"stone glass tnt bricks"`.

**Resultado** Use `split` para obter a lista. Faça a fila na ordem do pedido ao longo de X em Y = 0 e Z = −4. Escolha o início. Envie ao chat a quantidade de blocos `4`.

:::hint
Use o índice do item como X.
:::

:::hint
```python
order = "stone glass tnt bricks"
blocks = order.split()
mc.message(len(blocks))
for x in range(len(blocks)):
    mc.place(x, 0, -4, blocks[x])
```
:::
