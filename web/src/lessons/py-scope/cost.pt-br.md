**Dados**

`fare(n, price=6)` devolve o custo de `n` passagens. Compre três pelo preço normal e duas por 4 cada. Consulte novamente uma passagem normal.

**Resultado**

Envie ao chat os três totais em ordem. O resultado é `18`, `8`, `6`.

:::hint
O preço informado vale só para aquela chamada. Multiplique a quantidade pelo preço.
:::

:::hint
```python
def fare(n, price=6):
    return n * price


mc.message(fare(3))
mc.message(fare(2, 4))
mc.message(fare(1))
```
:::
