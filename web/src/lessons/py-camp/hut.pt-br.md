**Dados**

Em Y = −1 faça um piso 7 × 7 de `"oak_planks"` a partir de X = −10, Z = −14 com coordenadas crescentes. Sobre ele faça uma caixa oca de `"spruce_planks"` da mesma largura e profundidade, de Y = 0 a 3.

**Resultado**

Abra uma entrada de dois blocos de ar na vertical no meio da parede em Z = −8 e X = −7, a partir do chão ou do piso da caixa.

:::hint
Para o X da entrada some metade da largura ao início usando `//`. Coloque `"air"` só depois das paredes.
:::

:::hint
```python
x = -10
z = -14
size = 7
last = size - 1
door = x + size // 2
mc.message("Camp!")
mc.fill(
    x, -1, z,
    x + last, -1, z + last,
    "oak_planks",
)
mc.fill(
    x, 0, z,
    x + last, 3, z + last,
    "spruce_planks", mode="hollow",
)
mc.fill(
    door, 0, z + last,
    door, 1, z + last,
    "air",
)
```
:::
