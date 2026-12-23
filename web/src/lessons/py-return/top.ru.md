Верни стартовую программу с тремя башнями. Напиши функцию `top(x)`: она поднимается от земли и возвращает высоту **первого пустого** места на Z = −4.

Поставь на каждую башню красную шерсть с помощью `top`.

:::hint
Цикл `while` ты уже писал в уроке «Пока не доберёшься». Теперь он живёт внутри функции, а в конце — `return y`.
:::

:::hint
```python
def tower(x, height):
    mc.fill(
        x, 0, -4,
        x, 20, -4, "air",
    )
    mc.fill(
        x, 0, -4,
        x, height - 1, -4, "bricks",
    )


def top(x):
    y = 0
    block = mc.get_block(x, y, -4)
    while block != "air":
        y += 1
        block = mc.get_block(
            x, y, -4,
        )
    return y


tower(0, 5)
tower(3, 8)
tower(6, 3)

for x in range(0, 7, 3):
    y = top(x)
    mc.place(x, y, -4, "red_wool")
```
:::
