**Дано** За первое место ставь `gold_block`, за второе `iron_block`, за остальные `stone`. Игрок занял второе место.

**Результат** В (4, 0, −2) стоит железный блок.

:::hint
Выбери имя блока в каждой ветке и вызови `mc.place` один раз.
:::

:::hint
```python
rank = 2
if rank == 1:
    medal = "gold_block"
elif rank == 2:
    medal = "iron_block"
else:
    medal = "stone"
mc.place(4, 0, -2, medal)
```
:::
