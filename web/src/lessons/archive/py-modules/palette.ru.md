Настройки тоже удобно держать отдельно. Создай `palette.py` со списком материалов `WALLS`. Имя большими буквами говорит: это значение по ходу программы не меняют.

Пусть `house` получает и материал: `house(x, wall)`. В `main.py` пройди по списку, построй дом из каждого материала и фонарь рядом.

:::hint
В `palette.py` нет команд `mc`, поэтому и подключать его там не нужно. Дом с номером `i` стоит на `i * 8`.
:::

:::hint
```python
# palette.py
WALLS = [
    "bricks",
    "sandstone",
    "oak_planks",
]
```

```python
# builder.py
import atlantic_school as mc


def lamp(x):
    mc.place(x, 0, -4, "oak_log")
    mc.place(x, 1, -4, "glowstone")


def house(x, wall):
    mc.fill(
        x, 0, -12,
        x + 4, 3, -8,
        wall, mode="hollow",
    )
```

```python
# main.py
from builder import lamp, house
from palette import WALLS

for i in range(len(WALLS)):
    house(i * 8, WALLS[i])
    lamp(i * 8 + 6)
```
:::
