Поставь на пол домик из еловых досок `"spruce_planks"` высотой 4 блока. Чтобы внутри было пусто, добавь в конец `fill` режим `mode="hollow"`.

Потом прорежь вход в стене на `z + last`: два блока воздуха `"air"` ровно посередине.

:::hint
Четыре блока высоты — это Y от 0 до 3. Середина стены — `x + size // 2`. Сохрани её в переменную `door`.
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
