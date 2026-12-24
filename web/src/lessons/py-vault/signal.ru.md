**Дано** Пусть `left = True` и `right = False` показывают нажатия. Лифт должен сработать, только если нажата ровно одна плита.

**Результат** В (0, 0, −7) поставь `glowstone` при разрешении или `obsidian` при отказе. Жди светокамень. Проверь обе нажатые плиты.

:::hint
При ровно одной нажатой плите логические значения различаются.
:::

:::hint
```python
left = True
right = False
one = left != right
if one:
    block = "glowstone"
else:
    block = "obsidian"
mc.place(0, 0, -7, block)
```
:::
