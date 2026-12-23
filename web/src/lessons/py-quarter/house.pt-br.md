Escreva `house(x, wall)`:

- paredes: de (x, 0, −27) até (x + 4, 3, −22), vazias por dentro;
- telhado: uma camada de `"dark_oak_planks"` em Y = 4;
- entrada: dois blocos de ar no meio da parede Z = −22.

Construa uma casa em X = 0 e dê uma olhada lá dentro.

:::hint
São três comandos `fill`: paredes com `mode="hollow"`, telhado e entrada. O meio da casa é `x + 2`.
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


road(24)
house(0, "bricks")
```
:::
