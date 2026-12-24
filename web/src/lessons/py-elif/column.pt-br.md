**Dados** Leia o bloco em (3, 0, −4) com `mc.get_block`. `coal_ore` vale 1 ponto, `iron_ore` vale 3, `diamond_ore` vale 10 e outros blocos valem 0. Para a verificação, ponha minério de ferro à mão.

**Resultado** Limpe a coluna de (6, 0, −4) a (6, 9, −4) com `air`. A partir do chão, ponha um `gold_block` por ponto. Para ferro são três. Com zero, deixe vazio.

:::hint
O primeiro bloco fica na altura 0 e o último em `points - 1`. Monte a escala só se houver pontos.
:::

:::hint
```python
mc.fill(6, 0, -4, 6, 9, -4, "air")
ore = mc.get_block(3, 0, -4)
if ore == "coal_ore":
    points = 1
elif ore == "iron_ore":
    points = 3
elif ore == "diamond_ore":
    points = 10
else:
    points = 0
if points > 0:
    mc.fill(
        6, 0, -4, 6, points - 1, -4,
        "gold_block",
    )
```
:::
