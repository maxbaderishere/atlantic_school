**Dados**

Faça uma fileira de nove `"oak_planks"` a partir de (0, 0, −4) ao longo de X. Ache o meio com divisão inteira e ponha `"glowstone"` sobre ele.

**Resultado**

A luz fica em (4, 1, −4). Experimente comprimento 15 e o X da luz passa a 7.

:::hint
Se `length` é ímpar e a fileira começa no zero, o meio fica em `length // 2`.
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
