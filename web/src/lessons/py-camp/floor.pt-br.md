**Dados**

Troque a grama por `"oak_planks"` num quadrado de 7 × 7. Parta de (−10, −1, −14) aumentando X e Z.

**Resultado**

49 tábuas na mesma altura. O canto oposto fica em (−4, −1, −8).

:::hint
Some `size - 1` tanto a X quanto a Z.
:::

:::hint
```python
x = -10
z = -14
size = 7
last = size - 1
mc.fill(
    x, -1, z,
    x + last, -1, z + last,
    "oak_planks"
)
```
:::
