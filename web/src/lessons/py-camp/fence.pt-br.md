**Dados**

A partir de (−7, 0, 4) coloque 6 blocos de `"stone"` em X crescente.

**Resultado**

A última pedra fica em X = −2.

:::hint
Some o comprimento ao primeiro X e subtraia um.
:::

:::hint
```python
x = -7
n = 6
end = x + n - 1
mc.fill(x, 0, 4, end, 0, 4, "stone")
```
:::
