Uma string pode ser uma planta. O símbolo `#` é uma parte alta da muralha, com 4 blocos, e o `.` é uma parte baixa, com 2:

`plan = "#.##.##.#"`

Construa a muralha de `"stone_bricks"` em Z = −8. Depois desenhe a sua na string.

:::hint
Aqui o número ajuda: `for x in range(len(plan))`, e o símbolo é `plan[x]`. É ele que decide o valor de `height`.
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
