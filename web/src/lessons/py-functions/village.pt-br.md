Uma função pode perguntar várias coisas. Acrescente um segundo parâmetro, o material das paredes: `house(x, wall)`.

Construa duas casas de materiais diferentes: uma em X = 0 e outra em X = 7.

:::hint
Escreva `wall` entre os parênteses, depois de `x`, e use esse nome no lugar de `"oak_planks"`. Na chamada, passe o lugar e o material.
:::

:::hint
```python
def house(x, wall):
    mc.fill(
        x, 0, -12,
        x + 4, 3, -8,
        wall, mode="hollow",
    )
    mc.fill(
        x + 2, 0, -8,
        x + 2, 1, -8,
        "air",
    )


house(0, "oak_planks")
house(7, "bricks")
```
:::
