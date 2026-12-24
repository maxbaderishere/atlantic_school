**Dados** Em Z = −15, use `glass`. Para X de 0 a 7, Y vale o resto da divisão de X por 3.

**Resultado** Monte a lista e chame `mc.place_many` uma vez. As alturas são 0, 1, 2, 0, 1, 2, 0 e 1.

:::hint
Use `x % 3` dentro da descrição do bloco.
:::

:::hint
```python
wave = [
    [x, x % 3, -15, "glass"]
    for x in range(8)
]
mc.place_many(wave)
```
:::
