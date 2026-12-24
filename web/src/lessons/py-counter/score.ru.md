**Дано** Сделай ряд `stone` на X = 0…9, Y = 0, Z = −4. Поставь `gold_block` на X = 2, 3, 8 и `diamond_block` на X = 6. Золото стоит 5, алмаз 10, камень 0.

**Результат** Прочитай все десять клеток через `mc.get_block` и отправь в чат сумму очков. Ожидается 25.

:::hint
Для двух ценных блоков сделай разные ветки `if` и `elif`.
:::

:::hint
```python
mc.fill(0, 0, -4, 9, 1, -4, "air")
mc.fill(0, 0, -4, 9, 0, -4, "stone")
mc.place(2, 0, -4, "gold_block")
mc.place(3, 0, -4, "gold_block")
mc.place(6, 0, -4, "diamond_block")
mc.place(8, 0, -4, "gold_block")

score = 0
for x in range(10):
    block = mc.get_block(x, 0, -4)
    if block == "gold_block":
        score += 5
    elif block == "diamond_block":
        score += 10
mc.message("Очки: " + str(score))
```
:::
