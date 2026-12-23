Leia as duas chaves. A resposta de uma condição pode ficar em uma variável: `left_ok = left == "gold_block"`.

Faça três caminhos: as duas certas abrem a porta; só uma, “Uma chave serve”; nenhuma, “Fechado”.

:::hint
Teste primeiro `left_ok and right_ok` e depois `left_ok or right_ok`. Na ordem contrária, a porta nunca abre.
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

left = mc.get_block(-12, 0, -4)
right = mc.get_block(-6, 0, -4)
left_ok = left == "gold_block"
right_ok = right == "emerald_block"
if left_ok and right_ok:
    mc.fill(
        -9, 0, -10,
        -9, 1, -10, "air",
    )
    mc.message("Aberto!")
elif left_ok or right_ok:
    mc.message("Uma serve")
else:
    mc.message("Fechado")
```
:::
