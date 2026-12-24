**Dados** A cor da equipe é `"Blue"` e no cadastro está `"blue"`. Compare os textos.

**Resultado** Envie a cor da equipe, a cor do cadastro e a comparação em mensagens separadas. Espere `Blue`, `blue`, `False`.

:::hint
O Python distingue maiúsculas de minúsculas.
:::

:::hint
```python
team = "Blue"
entry = "blue"
mc.message(team)
mc.message(entry)
mc.message(team == entry)
```
:::
