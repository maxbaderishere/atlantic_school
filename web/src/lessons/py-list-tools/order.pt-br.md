O pedido é `"stone glass tnt bricks"`. Transforme em lista e coloque os blocos em fila, Z = −4.

Escreva no chat quantos blocos há no pedido.

:::hint
Depois do `split`, você tem uma lista comum. O tamanho vem de `len(blocks)`, e o lugar na fila é o número do bloco.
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
