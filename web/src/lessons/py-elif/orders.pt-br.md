**Dados** São necessárias 3 picaretas e há 8 no depósito. Envie `BUY` se faltar, `EXACT` se houver a quantidade exata ou o número de picaretas extras se sobrar.

**Resultado** O chat mostra `5`. Teste também estoques de 3 e 2.

:::hint
No último ramo você já sabe que o estoque supera o pedido.
:::

:::hint
```python
stock = 8
need = 3
if stock < need:
    mc.message("BUY")
elif stock == need:
    mc.message("EXACT")
else:
    mc.message(stock - need)
```
:::
