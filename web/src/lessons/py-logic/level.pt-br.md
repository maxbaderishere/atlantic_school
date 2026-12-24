**Dados** Monte um muro de `stone_bricks` de (0, 0, −8) a (6, 3, −8) com porta de `oak_planks` de (3, 0, −8) a (3, 1, −8). Leia seu nível com `mc.get_xp()`. Para concluir, use nível 5 ou mais.

**Resultado** A partir do nível 5, troque as duas tábuas por `air`. Abaixo disso, mantenha a porta e avise no chat. No nível 5 a entrada fica aberta.

:::hint
Inclua o próprio 5 no teste. Se faltar experiência, some 5 níveis em separado com `mc.add_xp(5)` e tire esse comando do programa.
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
if level >= 5:
    mc.fill(
        3, 0, -8,
        3, 1, -8, "air",
    )
    mc.message("OPEN")
else:
    mc.message("STOP")
```
:::
