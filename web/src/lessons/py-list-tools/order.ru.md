Заказ: `"stone glass tnt bricks"`. Преврати его в список и поставь блоки в ряд, Z = −4.

В чат напиши, сколько блоков в заказе.

:::hint
После `split` перед тобой обычный список. Длину даст `len(blocks)`, а место в ряду — номер блока.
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
