**Dados** A travessia custa 7 moedas e você tem 4. Se der para pagar, escreva `PASS` no chat. Se faltar, diga quantas moedas faltam.

**Resultado** O chat mostrará `3`. O que acontece com sete moedas?

:::hint
Subtraia o saldo do preço só no ramo em que faltar dinheiro.
:::

:::hint
```python
coins = 4
price = 7
if coins >= price:
    mc.message("PASS")
else:
    mc.message(price - coins)
```
:::
