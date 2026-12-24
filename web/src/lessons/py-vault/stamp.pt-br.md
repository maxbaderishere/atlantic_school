**Dados** O selo no ingresso é `"fox"`. O exigido é `"owl"`. Guarde em `valid` se o selo serve.

**Resultado** Envie `ENTER` ao chat se aprovado ou `CHECK` se recusado. Espere `CHECK`.

:::hint
No `if` basta o nome da variável que já guarda o resultado.
:::

:::hint
```python
stamp = "fox"
valid = stamp == "owl"
if valid:
    mc.message("ENTER")
else:
    mc.message("CHECK")
```
:::
