Стартовая программа выкладывает плитки: X от 1 до 9, Z = 6. Напиши функцию `read_tile()`, которая возвращает номер плитки под игроком.

Дай игроку три секунды, чтобы встать, и отправь номер в чат. Проверь первую и последнюю плитку.

:::hint
Команда возвращает пять чисел, а нужно только первое: `pos[0]`. Кортеж читается по номеру, как список.
:::

:::hint
```python
def read_tile():
    pos = mc.get_player_pos()
    return int(pos[0])


for x in range(1, 10):
    if x % 2 == 0:
        color = "white_concrete"
    else:
        color = "blue_concrete"
    mc.place(x, -1, 6, color)

mc.message("Встань на плитку")
mc.wait(3)
mc.message(read_tile())
```
:::
