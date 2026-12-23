Обычно фонарь высотой 3, но иногда нужен другой. Параметру можно дать значение **по умолчанию**: `def lamp(x, height=3)`. Если при вызове число не сказали, возьмётся тройка.

Сделай `height` и `light` такими параметрами. Свет по умолчанию — `"glowstone"`. Построй три фонаря:

- обычный на X = 0;
- высотой 6 на X = 4;
- обычной высоты, но с `"sea_lantern"` на X = 8.

:::hint
Чтобы пропустить высоту, назови параметр по имени: `lamp(8, light="sea_lantern")`. Так же ты писал `mode="hollow"`.
:::

:::hint
```python
def lamp(
    x, height=3, light="glowstone"
):
    mc.fill(
        x, 0, -4,
        x, height - 1, -4,
        "oak_log",
    )
    mc.place(x, height, -4, light)


lamp(0)
lamp(4, 6)
lamp(8, light="sea_lantern")
```
:::
