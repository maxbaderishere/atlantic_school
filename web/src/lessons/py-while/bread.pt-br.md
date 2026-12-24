**Dados** Há 23 pães. Cada caminhada consome 4. Quantas caminhadas completas são possíveis?

**Resultado** Subtraia as porções com `while` e envie ao chat uma mensagem com o total de caminhadas `5`.

:::hint
Conte uma caminhada só se restarem pelo menos 4 pães.
:::

:::hint
```python
bread = 23
trips = 0
while bread >= 4:
    bread -= 4
    trips += 1
mc.message(trips)
```
:::
