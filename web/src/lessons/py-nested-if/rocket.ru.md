**Дано** Топлива 80, нужно 60. Люк открыт (`closed = False`). Если топлива хватит, проверь люк.

**Результат** Поставь в (2, 0, −3) `red_wool` при нехватке топлива, `yellow_wool` при открытом люке, `lime_wool` при готовности. Жди жёлтый сигнал.

:::hint
Выбери цвет внутри веток. Блок поставь после всех проверок.
:::

:::hint
```python
fuel = 80
closed = False
if fuel >= 60:
    if closed:
        lamp = "lime_wool"
    else:
        lamp = "yellow_wool"
else:
    lamp = "red_wool"
mc.place(2, 0, -3, lamp)
```
:::
