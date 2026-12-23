Escreva `lamp(x)`: um poste de `"oak_fence"` em Z = −21, com altura 3 e uma pedra luminosa no topo.

Coloque a lanterna ao lado da casa, em X = 6. As funções ficam em cima; as chamadas, embaixo.

:::hint
O poste ocupa Y de 0 a 2, então a luz fica em Y = 3.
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
