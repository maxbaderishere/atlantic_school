Coloque uma pedra luminosa `"glowstone"` no meio da ponte, na altura Y = 1. Deixe o Python calcular onde fica o meio.

Depois mude o tamanho para 15 e execute de novo. A lanterna mudou de lugar sozinha?

:::hint
Divida o tamanho por dois sem quebrar blocos: `length // 2`. A barra simples `/` não serve aqui.
:::

:::hint
```python
length = 9
last = length - 1
middle = length // 2
mc.fill(
    0, 0, -4,
    last, 0, -4,
    "oak_planks",
)
mc.place(middle, 1, -4, "glowstone")
```
:::
