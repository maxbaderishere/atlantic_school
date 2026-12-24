**Dados** Use `mc.get_block` para ler a chave esquerda em (−12, 0, −4) e a direita em (−6, 0, −4). A esquerda exige `gold_block` e a direita `emerald_block`. Crie uma porta de `iron_block` de (−9, 0, −10) a (−9, 1, −10).

**Resultado** Só com duas chaves certas, troque a porta por `air`, dê um diamante com `mc.give("diamond")` e toque `entity.player.levelup`. Nos outros casos toque `entity.lightning_bolt.thunder`. Avise no chat se abriu, se uma chave serve ou se nenhuma serve. Sem chaves espere trovão e porta fechada.

:::hint
Escolha o trovão de início. Se vencer, troque o nome do som. Fora dos ramos, chame `mc.play_sound(-9, 0, -4, sound)` para tocar o som entre as chaves.
:::

:::hint
```python
mc.fill(
    -9, 0, -10,
    -9, 1, -10, "iron_block",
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
    mc.message("OPEN")
    mc.give("diamond")
    sound = "entity.player.levelup"
elif left_ok or right_ok:
    mc.message("ONE")
else:
    mc.message("CLOSED")
mc.play_sound(-9, 0, -4, sound)
```
:::
