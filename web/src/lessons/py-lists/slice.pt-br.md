**Dados** Tempos de parada `[5, 2, 6, 3, 9]`.

**Resultado** Com uma fatia, retire a primeira e a última parada. Envie ao chat um número por vez, 2, 6 e 3 nessa ordem.

:::hint
O limite da direita fica fora da fatia.
:::

:::hint
```python
times = [5, 2, 6, 3, 9]
for t in times[1:-1]:
    mc.message(t)
```
:::
