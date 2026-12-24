**Dados** São 23 horas. A patrulha atua das 22h até antes das 6h. Em dia de folga (`holiday = True`), não há patrulha.

**Resultado** Em (2, 0, −9) ponha `glowstone` durante a patrulha ou `stone` na folga. Espere pedra.

:::hint
A noite se divide em duas partes antes e depois da meia-noite. Aplique o teste de folga às duas.
:::

:::hint
```python
h = 23
holiday = True
night = h >= 22 or h < 6
if night and not holiday:
    block = "glowstone"
else:
    block = "stone"
mc.place(2, 0, -9, block)
```
:::
