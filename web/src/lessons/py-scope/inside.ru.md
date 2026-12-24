**Дано**

Внутри `lamp(x)` задай `height = 3` и построй из `"oak_log"` столб этой высоты на Z = −4 от земли. На верхушку поставь `"glowstone"`.

**Результат**

Вызови `lamp(0)` и отправь в чат высоту столба `3` снаружи функции.

:::hint
Заверши функцию строкой `return height`. Сохрани результат вызова под новым именем.
:::

:::hint
```python
def lamp(x):
    height = 3
    mc.fill(
        x, 0, -4,
        x, height - 1, -4,
        "oak_log",
    )
    mc.place(
        x, height, -4, "glowstone",
    )
    return height


size = lamp(0)
mc.message(size)
```
:::
