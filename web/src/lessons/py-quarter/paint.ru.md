**Дано** Нарисуй пешеходный переход на Y = −1. Функция `stripe(x, color)` кладёт полосу от Z = −6 до −3. Функция `crossing(n)` выбирает по очереди `white_concrete` и `black_concrete`.

**Результат** Вызов `crossing(5)` рисует 5 полос от X = 0 до 4. Белые на 0, 2 и 4, чёрные на 1 и 3.

:::hint
Положи два цвета в список. Остаток от деления X на 2 даёт индекс цвета.
:::

:::hint
```python
def stripe(x, color):
    mc.fill(
        x, -1, -6, x, -1, -3, color
    )


def crossing(n):
    colors = [
        "white_concrete",
        "black_concrete",
    ]
    for x in range(n):
        stripe(x, colors[x % 2])


crossing(5)
```
:::
