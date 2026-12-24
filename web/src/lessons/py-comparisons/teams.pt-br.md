**Dados** Divida 17 jogadores igualmente entre 4 equipes. Compare o resto com zero.

**Resultado** Diga em uma única mensagem no chat se alguém vai ficar sem equipe. Com 17, espere `True`. Com 16, o resultado será `False`.

:::hint
O operador `%` calcula o resto. `!=` verifica se ele é diferente de zero.
:::

:::hint
```python
players = 17
left = players % 4
mc.message(left != 0)
```
:::
