**Dados** Número `5307`. Separe os algarismos com `while`.

**Resultado** Envie ao chat um algarismo por vez da direita para a esquerda. A sequência é 7, 0, 3 e 5.

:::hint
O zero no meio não interrompe o laço. Teste o número inteiro.
:::

:::hint
```python
n = 5307
while n > 0:
    mc.message(n % 10)
    n = n // 10
```
:::
