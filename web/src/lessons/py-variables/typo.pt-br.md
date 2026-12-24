**Dados**

O código tem `ore = "iron_ore"` e `mc.place(1, 0, -8, Ore)`. Corrija o nome.

**Resultado**

Aparece minério de ferro em (1, 0, −8). Envie `iron_ore` ao chat usando a mesma variável.

:::hint
Compare a primeira letra do nome na atribuição e na leitura. Maiúsculas e minúsculas fazem diferença.
:::

:::hint
```python
ore = "iron_ore"
mc.place(1, 0, -8, ore)
mc.message(ore)
```
:::
