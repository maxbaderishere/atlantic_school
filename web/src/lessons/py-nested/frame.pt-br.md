**Dados** Quadrado em Z = −26, X e Y de 0 a 4. Material `bricks`.

**Resultado** Com dois laços, faça apenas a borda. A moldura terá 16 tijolos.

:::hint
Escolha as posições onde X ou Y vale 0 ou 4.
:::

:::hint
```python
for x in range(5):
    for y in range(5):
        edge = x == 0 or x == 4
        if edge or y == 0 or y == 4:
            mc.place(
                x, y, -26, "bricks"
            )
```
:::
