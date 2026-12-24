**Dados** Salas de 1 a 20. Cada sala de número múltiplo de 4 contém um tesouro.

**Resultado** Pule salas vazias com `continue`. Pare no segundo tesouro. Envie ao chat apenas o número da sala `8`.

:::hint
Aumente o contador após verificar se a sala está vazia.
:::

:::hint
```python
found = 0
for room in range(1, 21):
    if room % 4 != 0:
        continue
    found += 1
    if found == 2:
        mc.message(room)
        break
```
:::
