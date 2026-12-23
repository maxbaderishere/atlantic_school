Coloque sobre o piso uma cabana de tábuas de pinheiro `"spruce_planks"` com 4 blocos de altura. Para ficar vazia por dentro, termine o `fill` com o modo `mode="hollow"`.

Depois abra a entrada na parede de `z + last`: dois blocos de ar `"air"`, bem no meio.

:::hint
Quatro blocos de altura vão de Y = 0 a Y = 3. O meio da parede é `x + size // 2`. Guarde esse valor na variável `door`.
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
