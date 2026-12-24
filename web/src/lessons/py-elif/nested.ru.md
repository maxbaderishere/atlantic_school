**Дано** Прочитай блок в (3, 0, −4) через `mc.get_block`. Уголь `coal_ore` даёт 1 очко, железо `iron_ore` даёт 3, алмазы `diamond_ore` дают 10. Другие блоки дают 0. Для зачёта поставь железную руду рукой.

**Результат** Очисти (6, 0, −4)…(6, 9, −4). Если есть очки, поставь от низа по `gold_block` за очко. Напиши в чат одно сообщение. Для `air` попроси руду, для другого блока без очков откажи, для руды напиши очки. Для железа жди `3` и три блока.

:::hint
После расчёта очков начни новую цепочку. Сначала проверь воздух, потом ноль очков, иначе строй столб.
:::

:::hint
```python
mc.fill(6, 0, -4, 6, 9, -4, "air")
ore = mc.get_block(3, 0, -4)
if ore == "coal_ore":
    points = 1
elif ore == "iron_ore":
    points = 3
elif ore == "diamond_ore":
    points = 10
else:
    points = 0
if ore == "air":
    mc.message("ORE?")
elif points == 0:
    mc.message("NO")
else:
    mc.message(points)
    mc.fill(
        6, 0, -4, 6, points - 1, -4,
        "gold_block",
    )
```
:::
