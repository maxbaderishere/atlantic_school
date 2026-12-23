Напиши `house(x, wall)`:

- стены: от (x, 0, −27) до (x + 4, 3, −22), внутри пусто;
- крыша: слой `"dark_oak_planks"` на Y = 4;
- вход: два блока воздуха посередине стены Z = −22.

Построй один дом на X = 0 и загляни внутрь.

:::hint
Три команды `fill`: стены с `mode="hollow"`, крыша, вход. Середина дома — `x + 2`.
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
