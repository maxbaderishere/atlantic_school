**Dados** Digite um número inteiro de moedas no console. O item custa 5 moedas. Para a verificação, digite `5`.

**Resultado** Indique em uma única mensagem no chat se dá para pagar com todas as moedas sem receber troco. A entrada `5` dá `True` e `6` dá `False`.

:::hint
`input()` devolve texto. Converta a resposta em número antes de comparar.
:::

:::hint
```python
coins = int(input())
mc.message(coins == 5)
```
:::
