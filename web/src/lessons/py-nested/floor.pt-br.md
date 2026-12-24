**Dados** Piso em Y = −1, X de 0 a 5 e Z de −12 a −7.

**Resultado** Com dois laços e `mc.place`, faça um quadrado de 6 × 6 de `white_concrete`.

:::hint
Use `range(-12, -6)` em Z. O comando fica dentro dos dois laços.
:::

:::hint
```python
for x in range(6):
    for z in range(-12, -6):
        mc.place(
            x, -1, z,
            "white_concrete",
        )
```
:::
