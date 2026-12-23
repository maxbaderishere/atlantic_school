Разожги костёр `"campfire"` в трёх шагах перед входом.

Теперь проверка проекта: поменяй `x` на 6 и запусти. Переехало всё? Потом попробуй `size = 9`. Если что-то осталось на месте, найди команду с готовым числом.

:::hint
Костёр стоит напротив входа, поэтому X у него тоже `door`. Меняется только Z.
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
mc.place(
    door, 0, z + last + 3,
    "campfire",
)
```
:::
