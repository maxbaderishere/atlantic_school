**Dados**

A função `treasure(x, z)` coloca `"gold_block"` no chão. Marque os pontos X = 2, Z = −6 e X = −6, Z = 2.

**Resultado**

Dois blocos de ouro em lugares diferentes. A altura de ambos é zero.

:::hint
Dentro de `mc.place` insira Y entre os argumentos recebidos.
:::

:::hint
```python
def treasure(x, z):
    mc.place(x, 0, z, "gold_block")


treasure(2, -6)
treasure(-6, 2)
```
:::
