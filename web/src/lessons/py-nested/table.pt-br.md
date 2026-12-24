**Dados** Os números `a` e `b` variam de 1 a 5 de forma independente. Para cada par, X vale `2 * a` e Z vale `-40 + 2 * b`.

**Resultado** Faça 25 torres de `prismarine` a partir de Y = 0 com altura `a * b`. Para 3 e 4, a altura é 12.

:::hint
O topo em `mc.fill` fica uma unidade abaixo da altura.
:::

:::hint
```python
for a in range(1, 6):
    for b in range(1, 6):
        x = a * 2
        z = -40 + b * 2
        top = a * b - 1
        mc.fill(
            x, 0, z,
            x, top, z, "prismarine",
        )
```
:::
