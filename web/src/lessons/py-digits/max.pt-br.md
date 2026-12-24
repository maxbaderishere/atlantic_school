**Dados** Número `370152`. Separe os algarismos com `while`.

**Resultado** Ache o maior algarismo. Envie ao chat uma mensagem `7`.

:::hint
Comece com recorde 0 e atualize só ao achar um valor maior.
:::

:::hint
```python
n = 370152
best = 0
while n > 0:
    d = n % 10
    if d > best:
        best = d
    n = n // 10
mc.message(best)
```
:::
