Собери игру целиком: пять попыток, на каждую четыре секунды. Угадал — получи алмаз, и игра кончается. Попытки вышли — программа называет число.

Какая команда выходит из цикла раньше? А какая ветка цикла сработает, если выйти не пришлось?

:::hint
Победа — это `break`, поражение — `else` у цикла `for`. Так было в уроке «Стоп, магма!».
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
for n in range(1, 6):
    mc.message(f"Попытка {n}")
    mc.wait(4)
    guess = read_tile()
    if guess == secret:
        mc.message("Угадал!")
        mc.give("diamond")
        break
    if secret > guess:
        mc.message("Моё больше")
    else:
        mc.message("Моё меньше")
else:
    mc.message(f"Это было {secret}")
```
:::
