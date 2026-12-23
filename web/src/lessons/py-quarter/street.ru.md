Напиши `street(walls)`. Она получает список материалов и строит столько домов, сколько в нём значений. Шаг между домами — 8, рядом с каждым — фонарь. Длину дороги тоже посчитай из списка.

Построй улицу из кирпича, дуба и песчаника. Потом добавь в список два дома.

:::hint
Место дома с номером `i` — `i * 8`. Фонарь стоит на `x + 6`. Дорога: `road(len(walls) * 8)`.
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


def street(walls):
    road(len(walls) * 8)
    for i in range(len(walls)):
        x = i * 8
        house(x, walls[i])
        lamp(x + 6)


street([
    "bricks",
    "oak_planks",
    "sandstone",
])
```
:::
