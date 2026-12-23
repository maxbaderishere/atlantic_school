Замени траву под лагерем дубовыми досками `"oak_planks"`. Трава лежит на Y = −1.

Один угол пола — `x, -1, z`. Какой противоположный?

:::hint
К обоим числам угла прибавь `last`: `x + last` и `z + last`. Высота не меняется.
:::

:::hint
```python
x = -10
z = -14
size = 7
last = size - 1
mc.message("Camp!")
mc.fill(
    x, -1, z,
    x + last, -1, z + last,
    "oak_planks",
)
```
:::
