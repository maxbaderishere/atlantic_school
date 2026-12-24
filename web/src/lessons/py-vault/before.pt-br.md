**Dados** Você tem 8 moedas e uma chave custa 5. Guarde se dá para comprar uma chave. Compre uma se puder e compare o saldo com o preço de novo.

**Resultado** Envie duas respostas ao chat, antes e depois da compra. Espere `True` e depois `False`.

:::hint
Compare duas vezes, antes e depois de subtrair.
:::

:::hint
```python
coins = 8
cost = 5
before = coins >= cost
if before:
    coins = coins - cost
after = coins >= cost
mc.message(before)
mc.message(after)
```
:::
