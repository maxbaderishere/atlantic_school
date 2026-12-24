**Дано** Построй стену `stone_bricks` от (0, 0, −8) до (6, 3, −8) с дверью `oak_planks` от (3, 0, −8) до (3, 1, −8). Прочитай `mc.get_xp()` и блок в (3, 0, −4) через `mc.get_block`.

**Результат** Замени обе доски воздухом `air` только при уровне от 5 и золотом блоке `gold_block`. Для зачёта поставь золото и достигни уровня 5 или выше. При 4 дверь закрыта.

:::hint
Обязательны обе проверки, поэтому подойдёт `and`. Для разового добавления пяти уровней отдельно запусти `mc.add_xp(5)`.
:::

:::hint
```python
mc.fill(
    0, 0, -8,
    6, 3, -8, "stone_bricks",
)
mc.fill(
    3, 0, -8,
    3, 1, -8, "oak_planks",
)
level = mc.get_xp()
key = mc.get_block(3, 0, -4)
gold = key == "gold_block"
if level >= 5 and gold:
    mc.fill(
        3, 0, -8,
        3, 1, -8, "air",
    )
    mc.message("OPEN")
else:
    mc.message("STOP")
```
:::
