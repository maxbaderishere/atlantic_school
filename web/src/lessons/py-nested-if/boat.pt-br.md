**Dados** Digite o número de passageiros. Para a verificação, digite `5`. Cada um dos dois barcos tem três lugares.

**Resultado** Se o número for zero ou negativo, envie `EMPTY` ao chat. Se couberem todos, envie `GO`, caso contrário `WAIT`. Para 5, espere `GO`. Para 7, `WAIT`.

:::hint
Teste primeiro se há passageiros. Depois calcule a capacidade total.
:::

:::hint
```python
n = int(input())
if n > 0:
    if n <= 2 * 3:
        mc.message("GO")
    else:
        mc.message("WAIT")
else:
    mc.message("EMPTY")
```
:::
