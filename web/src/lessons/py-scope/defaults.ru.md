**Дано**

Функция `lamp` принимает X, высоту столба `height` и материал света `light`. Столб из `"oak_log"` начинается на Y = 0, Z = −4. По умолчанию высота 3, свет `"glowstone"` сверху.

**Результат**

На X = 0 обычный фонарь, на X = 4 высотой 6, на X = 8 обычной высоты с `"sea_lantern"`. Передавай только отличия.

:::hint
Назови третий аргумент `light` при вызове для X = 8. Это сохранит стандартную высоту.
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
