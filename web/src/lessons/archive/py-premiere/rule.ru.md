Сделай один ход игры: игрок действует, программа отвечает. Пока без повторов и приза.

В примере программа прячет клад, ждёт, смотрит, где игрок, и говорит расстояние до клада.

:::hint
Функция `turn` сама ждёт, читает место, сообщает расстояние и возвращает его. Округлить место вниз поможет `math.floor`.
:::

:::hint
```python
import math
import random

SIZE = 7


def build_arena():
    last = SIZE - 1
    mc.fill(
        0, -1, 0,
        last, -1, last,
        "white_concrete",
    )
    mc.message("Под полем клад!")
    mc.message("5 попыток, ищи")


def turn(gold_x, gold_z):
    mc.wait(5)
    pos = mc.get_player_pos()
    x = math.floor(pos[0])
    z = math.floor(pos[2])
    dx = gold_x - x
    dz = gold_z - z
    d = math.sqrt(dx * dx + dz * dz)
    mc.message(f"До клада: {d:.1f}")
    return d


build_arena()
gold_x = random.randint(0, SIZE - 1)
gold_z = random.randint(0, SIZE - 1)
turn(gold_x, gold_z)
```
:::
