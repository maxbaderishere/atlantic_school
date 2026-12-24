**Дано**

`house(x, wall)` строит полую коробку от (x, 0, −12) до (x + 4, 3, −8) из материала `wall`. Между углами на Z = −8 вырежи `"air"` для двери высотой два блока.

**Результат**

Два дома с входами. На X = 0 дом из `"oak_planks"`, на X = 7 из `"bricks"`.

:::hint
Передай в `mc.fill` имя `wall` без кавычек. Используй `mode="hollow"` для коробки, затем прорежь дверь.
:::

:::hint
```python
def house(x, wall):
    mc.fill(
        x, 0, -12,
        x + 4, 3, -8,
        wall, mode="hollow",
    )
    mc.fill(
        x + 2, 0, -8,
        x + 2, 1, -8,
        "air",
    )


house(0, "oak_planks")
house(7, "bricks")
```
:::
