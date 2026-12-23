Crie a lista de alturas 1, 4, 9, 16, 25, ou seja, 1·1, 2·2, 3·3 e assim por diante. Não digite os números: monte a lista em uma linha a partir de `range(1, 6)`.

Construa torres de `"copper_block"` com X de 1 a 5, Z = −12.

:::hint
`[n * n for n in range(1, 6)]`. Os números da lista começam em zero, mas as torres começam em X = 1.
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
