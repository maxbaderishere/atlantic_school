Пусть деревья будут разными: крона — случайный материал из списка, высота ствола — от 3 до 6.

А ещё спрячь чудо: примерно у **одного из десяти** деревьев крона золотая. Проверка на удачу: `random.random() < 0.1`.

:::hint
Дай функции ещё два параметра: `tree(x, z, height, crown)`. Выбирай их в цикле, перед вызовом. Расчистку сделай повыше.
:::

:::hint
```python
import random

CROWNS = [
    "moss_block",
    "lime_wool",
    "orange_wool",
]


def tree(x, z, height, crown):
    mc.fill(
        x - 1, height, z - 1,
        x + 1, height + 2, z + 1,
        crown,
    )
    mc.fill(
        x, 0, z,
        x, height, z, "oak_log",
    )


mc.fill(
    -21, 0, -41,
    21, 9, -19, "air",
)
for i in range(15):
    x = random.randint(-20, 20)
    z = random.randint(-40, -20)
    height = random.randint(3, 6)
    crown = random.choice(CROWNS)
    if random.random() < 0.1:
        crown = "gold_block"
    tree(x, z, height, crown)
```
:::
