**Dados** A cidade quer uma rua inteira com a chamada `street(walls)`. Reserve 8 posições em X por material da lista. A primeira casa começa em X = 0.

- `house(x, wall)` constrói uma casa oca de `wall` de (x, 0, −27) a (x + 4, 3, −22). O telhado de 5 por 6 usa `dark_oak_planks` em Y = 4. Abra uma entrada de dois blocos acima do piso no centro da parede em Z = −22.
- `lamp(x + 6)` coloca em Z = −21 três blocos de `oak_fence` a partir do chão e `glowstone` em Y = 3.
- `road(length)` faz uma rua de `gravel` a partir de X = 0, com comprimento de 8 blocos por casa, em Y = −1, de Z = −20 a −18.

**Resultado** Passe a lista `["bricks", "oak_planks", "sandstone"]`. Espere três casas em X = 0, 8 e 16, três luminárias e uma rua de 24 blocos. Passeie pela rua. Para criar a sua versão, inclua um quarto material só na lista e veja se nasce outra casa.

:::hint
O comprimento da rua depende de `len(walls)`. A casa de índice `i` começa em `i * 8`. Defina as funções antes da primeira chamada e teste cada uma separadamente.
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
