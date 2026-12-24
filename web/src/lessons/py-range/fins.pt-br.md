**Dados** Em Y = 1 e Z = −10, faça duas asas de `glass`. À direita, X de 2 a 5. À esquerda, de −2 a −5.

**Resultado** Use um laço para colocar oito blocos, dois por vez. Deixe o centro livre.

:::hint
Quando X vale `x` à direita, vale `-x` à esquerda.
:::

:::hint
```python
for x in range(2, 6):
    mc.place(x, 1, -10, "glass")
    mc.place(-x, 1, -10, "glass")
```
:::
