**Dados** Seis degraus de `bricks`. O primeiro fica em X = 1, Y = 0. Escolha um único Z para a escada.

**Resultado** A cada repetição, avance um bloco em X e suba um em Y. O último degrau fica em X = 6, Y = 5.

:::hint
Comece pelo par (1, 0). Para cada valor de `i`, a coordenada X vale uma unidade a mais que Y.
:::

:::hint
```python
for i in range(6):
    mc.place(i + 1, i, -5, "bricks")
```
:::
