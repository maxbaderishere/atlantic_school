**Dados** Números de `range(1, 6)`. A altura de cada torre é o quadrado do número.

**Resultado** Obtenha as alturas 1, 4, 9, 16 e 25 com uma compreensão. Construa torres de `copper_block` a partir de Y = 0, X de 1 a 5 e Z = −12.

:::hint
O quadrado de `n` vale `n * n`. A primeira torre tem índice 0 e X igual a 1.
:::

:::hint
```python
heights = [
    n * n for n in range(1, 6)
]
for i in range(len(heights)):
    top = heights[i] - 1
    mc.fill(
        i + 1, 0, -12,
        i + 1, top, -12,
        "copper_block",
    )
```
:::
