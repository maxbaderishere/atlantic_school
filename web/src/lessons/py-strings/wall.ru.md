Строка может быть чертежом. Пусть `#` — зубец крепости высотой 4 блока, а `.` — низкое место высотой 2:

`plan = "#.##.##.#"`

Построй стену из `"stone_bricks"` на Z = −8. Потом нарисуй в строке свою.

:::hint
Здесь удобен номер: `for x in range(len(plan))`, а символ — `plan[x]`. Он решает, какой будет `height`.
:::

:::hint
```python
plan = "#.##.##.#"
for x in range(len(plan)):
    if plan[x] == "#":
        height = 4
    else:
        height = 2
    mc.fill(
        x, 0, -8,
        x, height - 1, -8,
        "stone_bricks",
    )
```
:::
