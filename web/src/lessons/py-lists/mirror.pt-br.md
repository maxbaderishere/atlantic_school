**Dados** Metade da fila `["stone", "glass", "bricks"]`.

**Resultado** Some à lista uma cópia invertida. Coloque seis blocos a partir de (0, 0, −18) ao longo de X. No centro ficarão dois tijolos.

:::hint
A fatia `[::-1]` percorre a lista de trás para a frente.
:::

:::hint
```python
half = ["stone", "glass", "bricks"]
row = half + half[::-1]
for x in range(len(row)):
    mc.place(x, 0, -18, row[x])
```
:::
