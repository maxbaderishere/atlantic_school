**Dados** Monte uma sala oca de `deepslate_bricks` de (−12, 0, −16) a (−6, 3, −10) com `mode="hollow"`. Use dois blocos de `iron_block` para a porta e `diamond_block` como tesouro.

**Resultado** Porta de (−9, 0, −10) a (−9, 1, −10). Tesouro em (−9, 0, −13). Confira se o tesouro ficou no lugar.

:::hint
Com `mode="hollow"`, as faces são preenchidas e o interior fica vazio. Monte a sala antes da porta e do tesouro.
:::

:::hint
```python
mc.fill(
    -12, 0, -16,
    -6, 3, -10,
    "deepslate_bricks",
    mode="hollow",
)
mc.fill(
    -9, 0, -10,
    -9, 1, -10, "iron_block",
)
mc.place(
    -9, 0, -13, "diamond_block",
)
```
:::
