**Dados** O número `2741` indica alturas de torres de `quartz_block`. Para um número positivo, `n % 10` dá o último algarismo e `n // 10` o remove.

**Resultado** Enquanto o número for positivo, leia da direita para a esquerda. Construa a partir de Y = 0 em Z = −12. Em X = 0, 2, 4 e 6, obtenha alturas 2, 7, 4 e 1.

:::hint
O primeiro algarismo retirado está à direita. Comece em X = 6 e subtraia 2.
:::

:::hint
```python
number = 2741
x = 6
while number > 0:
    digit = number % 10
    if digit > 0:
        mc.fill(
            x, 0, -12,
            x, digit - 1, -12,
            "quartz_block",
        )
    number = number // 10
    x -= 2
```
:::
