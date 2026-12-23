Стартовая программа строит ряд из десяти блоков, X от 0 до 9. Среди камней спрятано золото.

Допиши цикл: он проходит весь ряд, смотрит каждый блок и считает золотые. В конце **один раз** напиши, сколько нашлось.

:::hint
Внутри цикла — условие, а внутри условия — `gold += 1`. Сообщение стоит без отступа, после цикла.
:::

:::hint
```python
mc.fill(0, 0, -4, 9, 1, -4, "air")
mc.fill(0, 0, -4, 9, 0, -4, "stone")
mc.place(2, 0, -4, "gold_block")
mc.place(3, 0, -4, "gold_block")
mc.place(6, 0, -4, "diamond_block")
mc.place(8, 0, -4, "gold_block")

gold = 0
for x in range(10):
    block = mc.get_block(x, 0, -4)
    if block == "gold_block":
        gold += 1
mc.message("Золота: " + str(gold))
```
:::
