**Дано** Через `mc.get_block` проверь (−2, 0, −4) и (2, 0, −4). Для зачёта обе клетки должны быть пусты.

**Результат** Если хотя бы одна клетка занята, поставь `red_wool` в (0, 0, −4), иначе `glass`. Жди стекло.

:::hint
Занятая клетка отличается от `"air"`.
:::

:::hint
```python
a = mc.get_block(-2, 0, -4)
b = mc.get_block(2, 0, -4)
if a != "air" or b != "air":
    block = "red_wool"
else:
    block = "glass"
mc.place(0, 0, -4, block)
```
:::
