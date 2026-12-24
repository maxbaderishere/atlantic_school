**Dados** As alturas dos troncos são `[2, 4, 3]`. A função `tree(x, h)` coloca `oak_log` do chão até h − 1 em Z = −9. Na altura h, faça uma copa quadrada de `lime_wool` de 3 por 3 centrada sobre o tronco.

**Resultado** A função `park(heights)` planta as árvores em X = 0, 4 e 8. O resultado são 9 troncos e 27 blocos de lã.

:::hint
No laço multiplique o índice por 4. Os lados da copa ficam a um bloco do centro em X e Z.
:::

:::hint
```python
def tree(x, h):
    mc.fill(
        x, 0, -9, x, h - 1, -9,
        "oak_log",
    )
    mc.fill(
        x - 1, h, -10,
        x + 1, h, -8, "lime_wool",
    )


def park(heights):
    for i in range(len(heights)):
        tree(i * 4, heights[i])


park([2, 4, 3])
```
:::
