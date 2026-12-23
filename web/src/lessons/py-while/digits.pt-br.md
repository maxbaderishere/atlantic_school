Pegue o número 2741 e construa uma coluna para cada algarismo: alturas 2, 7, 4, 1. O material é `"quartz_block"`, Z = −12.

- `number % 10` é o último algarismo.
- `number // 10` é o número sem o último algarismo.

Os algarismos saem do fim para o começo, então vá da direita para a esquerda: X = 6, 4, 2, 0.

:::hint
O laço continua `while number > 0`. Se o algarismo for 0, não há coluna: confira `digit > 0`.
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
