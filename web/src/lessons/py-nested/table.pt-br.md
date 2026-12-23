Construa a tabuada com torres. Os números `a` e `b` vão de 1 a 5, e a altura da torre é `a * b`.

Cada torre fica em X = `a * 2`, Z = `-40 + b * 2`. O material é `"prismarine"`. Onde vai ficar a mais alta?

:::hint
Para não escrever comandos longos, calcule `x`, `z` e `top` antes. O bloco de cima é `a * b - 1`.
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
