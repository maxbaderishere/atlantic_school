Faça uma fila de 12 blocos em Z = −12 com as cores da lista em círculo: vermelho, amarelo, verde, azul, vermelho de novo…

Os números da lista acabam no 3. O que fazer com o 4 para ele virar zero?

:::hint
Use o resto da divisão pelo tamanho da lista: `x % len(colors)`. Foi assim que voltamos ao começo do alfabeto na cifra.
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
