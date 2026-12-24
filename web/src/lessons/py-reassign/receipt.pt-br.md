**Dados**

A forja tinha 30 barras e gastou 8 em uma encomenda. Guarde a quantidade inicial em `before`.

**Resultado**

Envie ao chat duas mensagens, primeiro o saldo `22` e depois o estoque inicial `30`.

:::hint
Copie `stock` para `before` antes de recalcular. A ordem de exibição pode ser diferente.
:::

:::hint
```python
stock = 30
before = stock
stock = stock - 8
mc.message(stock)
mc.message(before)
```
:::
