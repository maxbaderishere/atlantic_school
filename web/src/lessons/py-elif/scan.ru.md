Сканер читает блок в точке (3, 0, −4) и считает очки. Уголь `"coal_ore"` он уже знает: 1 очко.

Научи его железу `"iron_ore"` — 3 очка — и алмазам `"diamond_ore"` — 10 очков. Всё остальное — 0. Поставь руду рукой и проверь каждую.

:::hint
Добавь две ветки `elif` между `if` и `else`. В каждой — своё значение `points`.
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
```
:::
