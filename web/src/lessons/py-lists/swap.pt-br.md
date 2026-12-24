**Dados** Lista `["stone", "sand", "glass"]`. Troque o segundo material por `bricks`.

**Resultado** Em Y = 0 e Z = −7, coloque em X = 0, 1 e 2 pedra, tijolos e vidro.

:::hint
O segundo item tem índice 1.
:::

:::hint
```python
row = ["stone", "sand", "glass"]
row[1] = "bricks"
for x in range(len(row)):
    mc.place(x, 0, -7, row[x])
```
:::
