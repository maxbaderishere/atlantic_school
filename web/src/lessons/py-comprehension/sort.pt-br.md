O programa inicial faz uma fila de montanhas. Atrás dela, em Z = −8, construa as mesmas montanhas **da mais baixa para a mais alta**.

Escreva no chat a altura da maior.

:::hint
Guarde a lista nova em uma variável: `ordered = sorted(heights)`. O laço é o mesmo, com `ordered` e outro Z.
:::

:::hint
```python
heights = [5, 2, 7, 1, 4]
for x in range(len(heights)):
    top = heights[x] - 1
    mc.fill(
        x, 0, -4,
        x, top, -4, "stone",
    )

ordered = sorted(heights)
for x in range(len(ordered)):
    top = ordered[x] - 1
    mc.fill(
        x, 0, -8,
        x, top, -8, "bricks",
    )
mc.message(max(heights))
```
:::
