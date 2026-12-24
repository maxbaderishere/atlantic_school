**Дано**

Снаружи `color = "blue_wool"`. Внутри `paint()` задай `color = "red_wool"` и поставь блок в (2, 0, 4). После вызова поставь в (3, 0, 4) блок из внешней переменной.

**Результат**

Слева красная шерсть, справа синяя.

:::hint
Второй `mc.place` должен быть вне функции.
:::

:::hint
```python
color = "blue_wool"


def paint():
    color = "red_wool"
    mc.place(2, 0, 4, color)


paint()
mc.place(3, 0, 4, color)
```
:::
