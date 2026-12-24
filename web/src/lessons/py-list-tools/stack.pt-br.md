**Dados** Mapas `["N", "S", "E"]` empilhados de baixo para cima.

**Resultado** Retire o mapa de cima duas vezes com `pop()`. Envie as letras retiradas ao chat em duas mensagens `E`, `S`.

:::hint
Sem índice, `pop()` retira o último item.
:::

:::hint
```python
maps = ["N", "S", "E"]
for i in range(2):
    mc.message(maps.pop())
```
:::
