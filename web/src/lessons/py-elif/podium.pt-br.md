**Dados** Use `gold_block` para o primeiro lugar, `iron_block` para o segundo e `stone` para os demais. A pessoa ficou em segundo.

**Resultado** Um bloco de ferro em (4, 0, −2).

:::hint
Escolha o nome do bloco em cada ramo e chame `mc.place` uma vez.
:::

:::hint
```python
rank = 2
if rank == 1:
    medal = "gold_block"
elif rank == 2:
    medal = "iron_block"
else:
    medal = "stone"
mc.place(4, 0, -2, medal)
```
:::
