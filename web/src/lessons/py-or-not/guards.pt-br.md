**Dados** Ambos os turnos estão vazios. Use `day = False` e `night = False`. Há algum turno no posto? É preciso chamar alguém se não houver nenhum?

**Resultado** Envie as respostas ao chat na ordem, `False` e `True`.

:::hint
Guarde o resultado de `or` numa variável. A segunda resposta será sua negação.
:::

:::hint
```python
day = False
night = False
staffed = day or night
mc.message(staffed)
mc.message(not staffed)
```
:::
