Теперь находки стоят по-разному: золото — 5 очков, алмаз — 10. Посчитай общую сумму `score`.

Сначала посчитай на бумаге: сколько должно выйти?

:::hint
Нужны две ветки: `if` для золота и `elif` для алмаза. В каждой `score` растёт на своё число.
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
