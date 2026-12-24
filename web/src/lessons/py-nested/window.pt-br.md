**Dados** Cinco colunas em X de 0 a 4, três linhas em Y de 0 a 2 e Z = −15.

**Resultado** Use dois laços para formar uma parede de 15 blocos de `glass`.

:::hint
A altura muda no laço interno.
:::

:::hint
```python
for x in range(5):
    for y in range(3):
        mc.place(x, y, -15, "glass")
```
:::
