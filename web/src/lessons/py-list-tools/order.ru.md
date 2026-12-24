**Дано** Строка заказа `"stone glass tnt bricks"`.

**Результат** Через `split` получи список. Выложи по порядку ряд вдоль X на Y = 0, Z = −4. Начало выбери сам. В чат выведи число блоков `4`.

:::hint
Номер элемента пригодится как X.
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
