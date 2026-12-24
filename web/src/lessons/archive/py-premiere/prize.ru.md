Собери игру целиком: ходы повторяются, есть понятная победа и понятный проигрыш. Добавь награду и звук.

Проверь оба конца. Чтобы быстро проверить победу, на время напечатай ответ в консоль.

:::hint
Функция `play` возвращает `True` или `False`, а награда зависит от её ответа. `return` внутри цикла сразу заканчивает игру.
:::

:::hint
```python
import math
import random

SIZE = 7
TURNS = 5
WIN = "entity.player.levelup"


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


def play(gold_x, gold_z):
    for n in range(TURNS):
        d = turn(gold_x, gold_z)
        if d == 0:
            return True
    return False


build_arena()
gold_x = random.randint(0, SIZE - 1)
gold_z = random.randint(0, SIZE - 1)
won = play(gold_x, gold_z)
mc.place(
    gold_x, -1, gold_z,
    "gold_block",
)
if won:
    mc.message("Клад твой!")
    mc.give("diamond", 3)
    mc.play_sound(3, 0, 3, WIN)
else:
    mc.message("Клад был тут")
```
:::
