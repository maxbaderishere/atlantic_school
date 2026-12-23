Monte o jogo completo: as jogadas se repetem, e a vitória e a derrota ficam claras. Acrescente prêmio e som.

Teste os dois finais. Para testar a vitória rapidamente, mostre a resposta no console por um tempo.

:::hint
A função `play` devolve `True` ou `False`, e o prêmio depende dessa resposta. Um `return` dentro do laço encerra o jogo na hora.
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
    mc.message("Há um tesouro!")
    mc.message("5 tentativas")


def turn(gold_x, gold_z):
    mc.wait(5)
    pos = mc.get_player_pos()
    x = math.floor(pos[0])
    z = math.floor(pos[2])
    dx = gold_x - x
    dz = gold_z - z
    d = math.sqrt(dx * dx + dz * dz)
    mc.message(f"Faltam: {d:.1f}")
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
    mc.message("É seu!")
    mc.give("diamond", 3)
    mc.play_sound(3, 0, 3, WIN)
else:
    mc.message("Estava ali")
```
:::
