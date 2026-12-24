**Dados** Monte um muro de `stone_bricks` de (0, 0, −8) a (6, 3, −8) com porta de `oak_planks` de (3, 0, −8) a (3, 1, −8). Leia o nível `mc.get_xp()` e a chave `mc.get_block(3, 0, -4)`.

**Resultado** Envie o nome do bloco encontrado ao chat. Abra a porta com `air` só a partir do nível 5 com `gold_block` ou `diamond_block`. Para concluir, coloque um bloco de diamante em (3, 0, −4) com nível 5 ou mais. Espere `diamond_block` no chat. No nível 4 nenhuma chave serve.

:::hint
Agrupe as opções de chave e depois confira o nível. Se precisar, execute `mc.add_xp(5)` uma vez em separado.
:::

:::hint
```python
mc.fill(
    0, 0, -8,
    6, 3, -8, "stone_bricks",
)
mc.fill(
    3, 0, -8,
    3, 1, -8, "oak_planks",
)
level = mc.get_xp()
key = mc.get_block(3, 0, -4)
mc.message(key)
gold = key == "gold_block"
gem = key == "diamond_block"
if level >= 5 and (gold or gem):
    mc.fill(
        3, 0, -8,
        3, 1, -8, "air",
    )
    mc.message("OPEN")
else:
    mc.message("STOP")
```
:::
