Também é bom separar os ajustes. Crie `palette.py` com a lista de materiais `WALLS`. O nome em maiúsculas avisa: esse valor não muda durante o programa.

Faça `house` receber também o material: `house(x, wall)`. No `main.py`, percorra a lista e construa uma casa de cada material, com uma lanterna ao lado.

:::hint
O `palette.py` não usa comandos do `mc`, então não precisa importar. A casa de número `i` fica em `i * 8`.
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
