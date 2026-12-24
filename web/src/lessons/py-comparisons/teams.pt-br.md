**Dados** Divida 17 jogadores igualmente entre 4 equipes. Compare o resto com zero.

**Resultado** Envie em duas mensagens quantos jogadores sobraram e se há alguém sem equipe. Para 17 espere `1` e `True`, para 16, `0` e `False`.

:::hint
O operador `%` calcula o resto. `!=` verifica se ele é diferente de zero.
:::

:::hint
```python
players = 17
left = players % 4
mc.message(left)
mc.message(left != 0)
```
:::
