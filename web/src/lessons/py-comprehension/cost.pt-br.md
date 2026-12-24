**Dados** Comprimentos `[3, 2, 6]`. Cada metro custa 4 moedas.

**Resultado** Crie os custos por compreensão de lista e envie ao chat um total `44`.

:::hint
Multiplique cada comprimento e use `sum`.
:::

:::hint
```python
sizes = [3, 2, 6]
costs = [n * 4 for n in sizes]
mc.message(sum(costs))
```
:::
