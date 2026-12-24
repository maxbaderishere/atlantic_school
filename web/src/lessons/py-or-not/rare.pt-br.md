**Dados** O bilhete tem número 15. Ganham os múltiplos de 3 ou de 5. Mesmo acertando os dois, há um só prêmio.

**Resultado** Uma só mensagem no chat. `WIN` se ganhar e `LOSE` se perder. Para 15, espere `WIN`.

:::hint
Um único `if` com dois testes de resto evita o prêmio duplo.
:::

:::hint
```python
n = 15
if n % 3 == 0 or n % 5 == 0:
    mc.message("WIN")
else:
    mc.message("LOSE")
```
:::
