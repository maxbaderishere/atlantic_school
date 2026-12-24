**Dados** Digite um número inteiro de moedas no console. O item custa 5 moedas. Para a verificação, digite `5`.

**Resultado** Coloque o produto `gold_block` em (2, 0, −6). Diga em uma mensagem no chat se dá para pagar com todas as moedas sem receber troco. Para 5 espere `True`, para 6, `False`.

:::hint
`input()` devolve texto. Converta a resposta em número antes de comparar.
:::

:::hint
```python
coins = int(input())
mc.place(2, 0, -6, "gold_block")
mc.message(coins == 5)
```
:::
