**Dados** No primeiro dia, a mina produziu 4 lingotes. Cada dia seguinte rendeu 3 a mais. Foram cinco dias.

**Resultado** Some a produção em um laço e envie apenas o total `50` ao chat.

:::hint
Primeiro some a produção do dia ao total, depois aumente a produção em 3.
:::

:::hint
```python
total = 0
batch = 4
for day in range(5):
    total += batch
    batch += 3
mc.message(total)
```
:::
