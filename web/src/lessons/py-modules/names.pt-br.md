Acrescente a `builder.py` a função `house(x)`: uma caixa de tábuas de carvalho de (x, 0, −12) até (x + 4, 3, −8), vazia por dentro.

Dá para importar só alguns nomes, em vez do arquivo inteiro. Aí não precisa do ponto:

```python
from builder import lamp, house
```

No `main.py`, construa duas casas e uma lanterna entre elas.

:::hint
Coloque as casas em X = 0 e X = 8. A lanterna fica em X = 6.
:::

:::hint
```python
# builder.py
import atlantic_school as mc


def lamp(x):
    mc.place(x, 0, -4, "oak_log")
    mc.place(x, 1, -4, "glowstone")


def house(x):
    mc.fill(
        x, 0, -12,
        x + 4, 3, -8,
        "oak_planks", mode="hollow",
    )
```

```python
# main.py
from builder import lamp, house

house(0)
house(8)
lamp(6)
```
:::
