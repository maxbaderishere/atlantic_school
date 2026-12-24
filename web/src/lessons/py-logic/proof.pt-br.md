**Dados** Use `a = True`, `b = False` e `c = False`. Compare `a or b and c` com `(a or b) and c`.

**Resultado** No chat, `True` e `False` nessa ordem.

:::hint
Na primeira linha, `and` tem prioridade sobre `or`. Na segunda, `or` vem primeiro.
:::

:::hint
```python
a = True
b = False
c = False
mc.message(a or b and c)
mc.message((a or b) and c)
```
:::
