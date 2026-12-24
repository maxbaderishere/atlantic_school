**Дано** Заполни камнем `stone` ряд на X = 0…9, Y = 0, Z = −4. Замени камень на `gold_block` при X = 1, 4 и 7.

**Результат** Прочитай через `mc.get_block` все десять клеток. Отправь в чат одно сообщение с количеством золотых блоков. Получится 3.

:::hint
Прибавляй 1, если имя блока совпало с `gold_block`. Вывод сделай после цикла.
:::

:::hint
```python
mc.fill(
    0, 0, -4, 9, 0, -4, "stone"
)
for x in range(1, 8, 3):
    mc.place(x, 0, -4, "gold_block")

gold = 0
for x in range(10):
    block = mc.get_block(x, 0, -4)
    if block == "gold_block":
        gold += 1
mc.message(gold)
```
:::
