**Дано** Прочитай блок в (3, 0, −4) через `mc.get_block`. Уголь `coal_ore` даёт 1 очко, железо `iron_ore` даёт 3, алмазы `diamond_ore` дают 10. Другие блоки дают 0. Для зачёта поставь железную руду рукой.

**Результат** В чат идёт число очков. Для железа жди `3`.

:::hint
Три совпадения удобно записать как `if` и два `elif`. Запиши ноль в `else`.
:::

:::hint
```python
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
```
:::
