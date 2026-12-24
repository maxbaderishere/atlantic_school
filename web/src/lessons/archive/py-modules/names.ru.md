Добавь в `builder.py` функцию `house(x)`: коробка из дубовых досок от (x, 0, −12) до (x + 4, 3, −8), внутри пусто.

Можно подключить не весь файл, а отдельные имена. Тогда точка не нужна:

```python
from builder import lamp, house
```

Построй в `main.py` два дома и фонарь между ними.

:::hint
Дома поставь на X = 0 и X = 8, тогда фонарь встанет на X = 6.
:::

:::hint
```python
# builder.py
import atlantic_school as mc


def lamp(x):
    mc.place(x, 0, -4, "oak_log")
    mc.place(x, 1, -4, "glowstone")


def house(x):
    mc.fill(
        x, 0, -12,
        x + 4, 3, -8,
        "oak_planks", mode="hollow",
    )
```

```python
# main.py
from builder import lamp, house

house(0)
house(8)
lamp(6)
```
:::
