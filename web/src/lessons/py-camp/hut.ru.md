**Дано**

На Y = −1 настели пол 7 × 7 из `"oak_planks"` от X = −10, Z = −14 в сторону роста координат. Над ним поставь полую коробку `"spruce_planks"` той же ширины и глубины, от Y = 0 до 3.

**Результат**

В центре стены на Z = −8 прорежь два блока воздуха по вертикали на X = −7, с уровня земли или с пола коробки.

:::hint
Для X входа прибавь к началу половину ширины через `//`. Поставь `"air"` только после постройки стен.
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
