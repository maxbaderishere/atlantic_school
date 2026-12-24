**Дано** Строка заказа `"stone glass tnt bricks"`.

**Результат** Не меняй исходную строку. В списке убери `tnt`, вставь `gold_block` в начало и добавь `glass` в конец. Выложи пять блоков в этом порядке по X на Y = 0, Z = −4. Начало выбери сам.

:::hint
Соедини `remove`, `insert` и `append`.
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
