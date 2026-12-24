**Dados**

Três blocos de `"bricks"`. Comece em (−3, 0, −2), avance uma casa aumentando X e depois uma diminuindo Z.

**Resultado**

Os tijolos formam uma curva no chão.

:::hint
Primeiro troque −3 por −2. Na curva, mude o terceiro número e mantenha a altura em zero.
:::

:::hint
```python
mc.place(-3, 0, -2, "bricks")
mc.place(-2, 0, -2, "bricks")
mc.place(-2, 0, -3, "bricks")
```
:::
