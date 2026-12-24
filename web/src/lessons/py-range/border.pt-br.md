**Dados** Coloque marcas de `gold_block` em X ímpar de −5 a 5, com Y = 0 e Z = −7.

**Resultado** Use um laço para colocar seis marcas. Em X = 0 não pode haver ouro.

:::hint
O passo de −5 a −3 é igual ao de −1 a 1.
:::

:::hint
```python
gold = "gold_block"
for x in range(-5, 6, 2):
    mc.place(x, 0, -7, gold)
```
:::
