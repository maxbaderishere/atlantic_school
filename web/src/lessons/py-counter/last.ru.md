Поставь светокамень над **самым дальним** золотом. Светокамень должен быть один.

Заведи `last = -1` — «ещё ничего не нашли». Каждый раз, увидев золото, запоминай его X. Если после цикла всё ещё −1, напиши «Золота нет».

:::hint
Внутри цикла: `last = x`. Новое место заменит старое, и в конце останется последнее. Светокамень ставь уже после цикла.
:::

:::hint
```python
mc.fill(0, 0, -4, 9, 1, -4, "air")
mc.fill(0, 0, -4, 9, 0, -4, "stone")
mc.place(2, 0, -4, "gold_block")
mc.place(3, 0, -4, "gold_block")
mc.place(6, 0, -4, "diamond_block")
mc.place(8, 0, -4, "gold_block")

last = -1
for x in range(10):
    block = mc.get_block(x, 0, -4)
    if block == "gold_block":
        last = x
if last == -1:
    mc.message("Золота нет")
else:
    mc.place(
        last, 1, -4, "glowstone",
    )
```
:::
