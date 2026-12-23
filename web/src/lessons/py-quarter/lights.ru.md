Напиши `lamp(x)`: столб из `"oak_fence"` на Z = −21, высота 3, наверху светокамень.

Поставь фонарь рядом с домом, на X = 6. Функции пиши вверху, вызовы — внизу.

:::hint
Столб занимает Y от 0 до 2, значит свет стоит на Y = 3.
:::

:::hint
```python
def road(length):
    mc.fill(
        0, -1, -20,
        length, -1, -18, "gravel",
    )


def house(x, wall):
    mc.fill(
        x, 0, -27,
        x + 4, 3, -22,
        wall, mode="hollow",
    )
    mc.fill(
        x, 4, -27,
        x + 4, 4, -22,
        "dark_oak_planks",
    )
    mc.fill(
        x + 2, 0, -22,
        x + 2, 1, -22, "air",
    )


def lamp(x):
    mc.fill(
        x, 0, -21,
        x, 2, -21, "oak_fence",
    )
    mc.place(x, 3, -21, "glowstone")


road(24)
house(0, "bricks")
lamp(6)
```
:::
