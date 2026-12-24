**Dados** Número `10024`. Separe os algarismos com `while`.

**Resultado** Envie ao chat uma mensagem com a quantidade de algarismos `5`.

:::hint
Cada repetição remove um algarismo.
:::

:::hint
```python
n = 10024
size = 0
while n > 0:
    size += 1
    n = n // 10
mc.message(size)
```
:::
