**Dados** Texto `"A,B,C"`.

**Resultado** Separe as estações pela vírgula e junte com hífen. Envie ao chat uma mensagem `A-B-C`.

:::hint
O separador de `split` fica nos parênteses e o de `join` vem antes do ponto.
:::

:::hint
```python
stops = "A,B,C".split(",")
mc.message("-".join(stops))
```
:::
