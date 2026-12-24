**Dados** Plano `["ABC", "DEF", "GHI"]`.

**Resultado** Use dois índices para selecionar o centro. Envie um símbolo `E` ao chat.

:::hint
A linha e a coluna centrais têm o mesmo índice.
:::

:::hint
```python
plan = ["ABC", "DEF", "GHI"]
mc.message(plan[1][1])
```
:::
