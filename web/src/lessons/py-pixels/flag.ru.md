**Дано** Схема `["bbb", "www"]`. Буква `b` обозначает `blue_wool`, `w` обозначает `white_wool`. Левый нижний угол (0, 0, −9).

**Результат** Построй прямоугольник 3 × 2, синий сверху и белый снизу.

:::hint
Для выбора цвета внутри цикла пригодится `if`.
:::

:::hint
```python
flag = ["bbb", "www"]
for row in range(2):
    y = 1 - row
    for x in range(3):
        if flag[row][x] == "b":
            color = "blue_wool"
        else:
            color = "white_wool"
        mc.place(x, y, -9, color)
```
:::
