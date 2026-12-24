**Дано** Город заказал целую улицу одной командой `street(walls)`. На каждый материал в списке отведи 8 клеток по X. Первый дом начинается с X = 0.

- `house(x, wall)` строит полую коробку из `wall` от (x, 0, −27) до (x + 4, 3, −22). Крыша 5 на 6 из `dark_oak_planks` на Y = 4. Вырежи вход в два блока над полом по центру стены на Z = −22.
- `lamp(x + 6)` ставит на Z = −21 три `oak_fence` от земли и `glowstone` на Y = 3.
- `road(length)` кладёт дорогу из `gravel` от X = 0 длиной 8 клеток на дом, на Y = −1, от Z = −20 до −18.

**Результат** Передай список `["bricks", "oak_planks", "sandstone"]`. Получатся три дома на X = 0, 8, 16, три фонаря и дорога длиной 24. Пройдись по улице. Для своего варианта добавь четвёртый материал только в список и проверь, появится ли новый дом.

:::hint
Размер улицы зависит от `len(walls)`. У дома с индексом `i` начало на `i * 8`. Определи функции до первого вызова и проверь каждую отдельно.
:::

:::hint
```python
def road(length):
    mc.fill(
        0, -1, -20,
        length - 1, -1, -18,
        "gravel",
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
        x + 2, 1, -22,
        x + 2, 2, -22, "air",
    )


def lamp(x):
    mc.fill(
        x, 0, -21, x, 2, -21,
        "oak_fence",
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
