**Dados** Um quadrado de `sandstone` vai de (0, 0, −20) a (8, 0, −12). Cada camada sobe um bloco e recua um de cada lado.

**Resultado** Use um laço com `mc.fill` para fazer cinco camadas. Na altura 4 sobra um bloco no centro.

:::hint
Na altura `y`, a borda esquerda vale `y` e a direita vale `8 - y`. Ajuste também os limites de Z.
:::

:::hint
```python
for y in range(5):
    mc.fill(
        y, y, -20 + y,
        8 - y, y, -12 - y,
        "sandstone",
    )
```
:::
