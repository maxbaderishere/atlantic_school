**Dados** Monte um muro de `stone_bricks` de (0, 0, −8) a (6, 3, −8) com porta de `oak_planks` de (3, 0, −8) a (3, 1, −8). Leia `mc.get_xp()` e o bloco em (3, 0, −4) com `mc.get_block`.

**Resultado** Troque as duas tábuas por `air` só com nível a partir de 5 e `gold_block`. Para concluir, ponha ouro e tenha nível 5 ou mais. No nível 4 a porta fica fechada.

:::hint
As duas condições são obrigatórias, então use `and`. Para ganhar cinco níveis uma vez, execute `mc.add_xp(5)` em separado.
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
gold = key == "gold_block"
if level >= 5 and gold:
    mc.fill(
        3, 0, -8,
        3, 1, -8, "air",
    )
    mc.message("OPEN")
else:
    mc.message("STOP")
```
:::
