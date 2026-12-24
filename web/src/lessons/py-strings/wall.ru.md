**Дано**

`plan = "#.##.##.#"`

**Результат**

На Z = −8 построй стену из `stone_bricks` от X = 0 и Y = 0. Высота для `#` равна 4, для точки — 2.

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
