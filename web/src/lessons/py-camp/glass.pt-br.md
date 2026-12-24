**Dados**

Faça um cubo oco de `"glass"` de aresta 3 a partir de (7, 0, 2) com coordenadas crescentes. Coloque `"emerald_block"` no centro.

**Resultado**

A esmeralda em (8, 1, 3) fica cercada por 26 blocos de vidro.

:::hint
Use `mode="hollow"`. Some um a cada coordenada inicial para achar o centro.
:::

:::hint
```python
x = 7
z = 2
mc.fill(
    x, 0, z, x + 2, 2, z + 2,
    "glass", mode="hollow"
)
mc.place(
    x + 1, 1, z + 1, "emerald_block"
)
```
:::
