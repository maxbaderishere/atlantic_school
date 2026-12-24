**Dados** Número `6038`. Separe os algarismos com `while`.

**Resultado** Some os algarismos. Envie ao chat apenas a soma `17`.

:::hint
Some o último algarismo ao total antes de dividir.
:::

:::hint
```python
n = 6038
total = 0
while n > 0:
    total += n % 10
    n = n // 10
mc.message(total)
```
:::
