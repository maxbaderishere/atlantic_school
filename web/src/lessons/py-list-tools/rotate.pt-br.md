**Dados** Fila `"Leo Lia Tom"`.

**Resultado** Mova o primeiro para o fim duas vezes. Envie ao chat um texto `Tom Leo Lia`.

:::hint
`pop(0)` devolve o nome para `append`.
:::

:::hint
```python
team = "Leo Lia Tom".split()
for i in range(2):
    team.append(team.pop(0))
mc.message(" ".join(team))
```
:::
