**Dados** Número `32054`. Separe os algarismos com `while`.

**Resultado** Multiplique todos os algarismos diferentes de zero. Envie um único resultado ao chat `120`.

:::hint
Comece com 1. Pule o zero, mas reduza o número em todos os passos.
:::

:::hint
```python
n = 32054
product = 1
while n > 0:
    d = n % 10
    if d != 0:
        product *= d
    n = n // 10
mc.message(product)
```
:::
