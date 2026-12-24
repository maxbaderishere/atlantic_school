**Dados** Lista de materiais na ordem `red_wool`, `yellow_wool`, `lime_wool`, `blue_wool`.

**Resultado** Faça uma fila de 12 blocos ao longo de X em Y = 0 e Z = −12. Escolha onde começar. Repita as cores na ordem três vezes.

:::hint
O resto da divisão do passo pelo tamanho da lista dá o índice da próxima cor.
:::

:::hint
```python
colors = [
    "red_wool",
    "yellow_wool",
    "lime_wool",
    "blue_wool",
]
for x in range(12):
    n = x % len(colors)
    mc.place(x, 0, -12, colors[n])
```
:::
