Faça uma jogada: o jogador age e o programa responde. Por enquanto, sem repetição e sem prêmio.

No exemplo, o programa esconde o tesouro, espera, olha onde o jogador está e diz a distância.

:::hint
A função `turn` espera, lê o lugar, diz a distância e devolve esse valor. Para arredondar para baixo, use `math.floor`.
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


build_arena()
gold_x = random.randint(0, SIZE - 1)
gold_z = random.randint(0, SIZE - 1)
turn(gold_x, gold_z)
```
:::
