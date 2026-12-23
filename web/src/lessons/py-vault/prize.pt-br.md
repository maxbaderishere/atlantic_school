Dê personalidade ao jogo. Na vitória, entregue um diamante: `mc.give("diamond")`. Escolha um som para cada resposta:

- vitória: `"entity.player.levelup"`;
- alarme: `"entity.lightning_bolt.thunder"`.

O comando do som é `mc.play_sound(x, y, z, som)`. Toque o som perto do jogador.

:::hint
O nome do som depende do caminho, mas o lugar é o mesmo. Guarde o nome na variável `sound` e escreva `play_sound` uma vez só, depois de todos os caminhos.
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
sound = (
    "entity.lightning_bolt.thunder"
)
if left_ok and right_ok:
    mc.fill(
        -9, 0, -10,
        -9, 1, -10, "air",
    )
    mc.message("Aberto!")
    mc.give("diamond")
    sound = "entity.player.levelup"
elif left_ok or right_ok:
    mc.message("Uma serve")
else:
    mc.message("Fechado")
mc.play_sound(-9, 0, -4, sound)
```
:::
