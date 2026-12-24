**Dados**

23 jogadores formam equipes de 5. Só equipes completas embarcam.

**Resultado**

Envie ao chat só a quantidade de pessoas na margem, `3`. Marque a espera com `"red_wool"` em (2, 0, 2).

:::hint
Use o resto da divisão. Coloque a marca com `mc.place`.
:::

:::hint
```python
players = 23
mc.message(players % 5)
mc.place(2, 0, 2, "red_wool")
```
:::
