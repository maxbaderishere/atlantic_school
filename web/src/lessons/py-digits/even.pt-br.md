**Dados** Número `281406`. Separe os algarismos com `while`.

**Resultado** Envie ao chat a quantidade de algarismos pares em uma mensagem. Incluindo o zero, serão `5`.

:::hint
Teste o resto da divisão do algarismo retirado por 2.
:::

:::hint
```python
n = 281406
count = 0
while n > 0:
    d = n % 10
    if d % 2 == 0:
        count += 1
    n = n // 10
mc.message(count)
```
:::
