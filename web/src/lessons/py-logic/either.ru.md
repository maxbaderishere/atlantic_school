**Дано** Построй стену `stone_bricks` от (0, 0, −8) до (6, 3, −8) с дверью `oak_planks` от (3, 0, −8) до (3, 1, −8). Прочитай уровень `mc.get_xp()` и ключ `mc.get_block(3, 0, -4)`.

**Результат** Отправь в чат имя найденного блока. Открой дверь, заменив доски на `air`, только с уровня 5 при `gold_block` или `diamond_block`. Для зачёта поставь алмазный блок в (3, 0, −4) при уровне от 5. Жди в чате `diamond_block`. При уровне 4 оба ключа бесполезны.

:::hint
Собери варианты ключа вместе, потом проверь уровень. Если нужно, запусти `mc.add_xp(5)` отдельно один раз.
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
mc.message(key)
gold = key == "gold_block"
gem = key == "diamond_block"
if level >= 5 and (gold or gem):
    mc.fill(
        3, 0, -8,
        3, 1, -8, "air",
    )
    mc.message("OPEN")
else:
    mc.message("STOP")
```
:::
