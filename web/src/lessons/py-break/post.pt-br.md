**Dados** Caixas de 1 a 7. As caixas 2 e 5 estão trancadas.

**Resultado** Use `continue` para pular caixas trancadas. Envie um número por mensagem ao chat na ordem 1, 3, 4, 6 e 7.

:::hint
Combine os testes com `or`.
:::

:::hint
```python
for n in range(1, 8):
    if n == 2 or n == 5:
        continue
    mc.message(n)
```
:::
