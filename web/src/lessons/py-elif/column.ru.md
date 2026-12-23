Покажи очки постройкой: золотой столбик на X = 6, Z = −4 высотой `points` блоков.

Если очков нет, столбик не нужен. Проверь землю и алмазы.

:::hint
Сделай **отдельное** условие ниже: `if points > 0`. Верхний блок столбика — на `points - 1`.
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
mc.message(points)
if points > 0:
    mc.fill(
        6, 0, -4,
        6, points - 1, -4,
        "gold_block",
    )
```
:::
