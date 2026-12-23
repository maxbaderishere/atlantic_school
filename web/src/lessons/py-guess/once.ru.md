Пусть программа загадает число от 1 до 9 и сравнит с твоей плиткой. Ответов три: «Угадал!», «Моё число больше», «Моё число меньше».

Для проверки печатай загаданное число в консоль. Потом эту строчку сотри, чтобы не подглядывать.

:::hint
`secret = random.randint(1, 9)`. Дальше `if`, `elif` и `else`: равно, больше, меньше.
:::

:::hint
```python
import random


def read_tile():
    pos = mc.get_player_pos()
    return int(pos[0])


for x in range(1, 10):
    if x % 2 == 0:
        color = "white_concrete"
    else:
        color = "blue_concrete"
    mc.place(x, -1, 6, color)

secret = random.randint(1, 9)
mc.message("Встань на плитку")
mc.wait(4)
guess = read_tile()
if guess == secret:
    mc.message("Угадал!")
elif secret > guess:
    mc.message("Моё больше")
else:
    mc.message("Моё меньше")
```
:::
