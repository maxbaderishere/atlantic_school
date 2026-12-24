**Dados** Número `4082`. Separe os algarismos com `while`.

**Resultado** Forme um número com os algarismos invertidos. Envie ao chat uma única mensagem `2804`.

:::hint
Multiplique o valor acumulado por 10 para abrir espaço para o próximo algarismo.
:::

:::hint
```python
n = 4082
back = 0
while n > 0:
    back = back * 10 + n % 10
    n = n // 10
mc.message(back)
```
:::
