**Дано** Построй ряд из `stone` на X = 0…9, Y = 0, Z = −4. В точках X = 0, 5 и 8 замени камень на `gold_block`.

**Результат** Прочитай десять клеток через `mc.get_block`. Поставь один `glowstone` над золотом с наибольшим X, в (8, 1, −4). Для эксперимента убери всё золото из программы. Тогда отправь в чат сообщение об отсутствии золота.

:::hint
Заведи `last = -1`. При каждой находке меняй `last`. Реши, что делать, после цикла.
:::

:::hint
```python
mc.fill(0, 0, -4, 9, 1, -4, "air")
mc.fill(0, 0, -4, 9, 0, -4, "stone")
gold = "gold_block"
mc.place(0, 0, -4, gold)
mc.place(5, 0, -4, gold)
mc.place(8, 0, -4, gold)

last = -1
for x in range(10):
    block = mc.get_block(x, 0, -4)
    if block == gold:
        last = x
if last == -1:
    mc.message("gold_block = 0")
else:
    mc.place(
        last, 1, -4, "glowstone"
    )
```
:::
