**Dados** Número `281409`. Separe os algarismos com `while`.

**Resultado** Conte os algarismos pares, incluindo o zero. Envie ao chat um número, `4`.

:::hint
Teste o resto da divisão do algarismo retirado por 2.
:::

:::hint
```python
n = 281409
count = 0
while n > 0:
    d = n % 10
    if d % 2 == 0:
        count += 1
    n = n // 10
mc.message(count)
```
:::
