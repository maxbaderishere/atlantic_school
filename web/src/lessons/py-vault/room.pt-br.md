Construa a sala de `"deepslate_bricks"` no modo `"hollow"`. Faça a porta de `"iron_block"`. Dentro, no ponto (−9, 0, −13), coloque um bloco de diamante.

Por que o diamante vem depois da sala, e não antes?

:::hint
São três comandos: `fill` para a sala, `fill` para a porta e `place` para o tesouro. Os cantos estão no mapa.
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
