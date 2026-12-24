**Dados**

Um túnel começa em X = −7. Quatro trechos avançam 3 blocos cada na direção crescente de X. Nas duas pontas Y = 0 e Z = −8.

**Resultado**

Marque o início com `"stone"` e o fim com `"gold_block"`. O X final vale 5.

:::hint
Some o comprimento total ao início. Marque com `mc.place(x, y, z, material)`.
:::

:::hint
```python
start = -7
end = start + 4 * 3
mc.place(start, 0, -8, "stone")
mc.place(end, 0, -8, "gold_block")
```
:::
