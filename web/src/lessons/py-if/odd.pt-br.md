**Dados** Leia o número inteiro do carrinho pelo teclado. Para a verificação, digite `5`. Pares vão à esquerda e ímpares à direita.

**Resultado** No chat, `RIGHT` para 5 e `LEFT` para 6.

:::hint
Um número par dividido por 2 tem resto zero.
:::

:::hint
```python
cart = int(input())
if cart % 2 == 0:
    mc.message("LEFT")
else:
    mc.message("RIGHT")
```
:::
