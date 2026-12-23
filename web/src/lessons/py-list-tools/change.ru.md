Заказчик передумал:

- динамит `"tnt"` убрать, если он есть;
- золотой блок поставить **первым**;
- стекло добавить в конец.

Измени список командами, саму строку не трогай. Ряд строй уже из нового списка. Старый ряд сначала сотри: динамит мог остаться.

:::hint
Если убирать то, чего нет, `remove` остановит программу. Поэтому сначала спроси: `if "tnt" in blocks`.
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
