**Dados**

`plan = "#.##.##.#"`

**Resultado**

Em Z = −8, erga uma muralha de `stone_bricks` a partir de X = 0 e Y = 0. Altura 4 para `#` e 2 para o ponto.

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
