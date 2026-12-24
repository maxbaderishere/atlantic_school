**Dados** Texto `"glass  sand stone"` com espaço duplo.

**Resultado** Separe as palavras e envie ao chat a quantidade em um número `3`.

:::hint
`split()` sem argumento ignora espaços extras.
:::

:::hint
```python
line = "glass  sand stone"
mc.message(len(line.split()))
```
:::
