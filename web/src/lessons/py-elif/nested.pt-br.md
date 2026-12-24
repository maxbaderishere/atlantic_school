**Dados** Leia o bloco em (3, 0, −4) com `mc.get_block`. `coal_ore` vale 1 ponto, `iron_ore` vale 3, `diamond_ore` vale 10 e outros blocos valem 0. Para a verificação, ponha minério de ferro à mão.

**Resultado** Limpe de (6, 0, −4) a (6, 9, −4). Se houver pontos, ponha um `gold_block` por ponto a partir da base. Envie uma mensagem. Para `air` peça minério, para outro bloco sem pontos recuse e para minério diga a pontuação. Para ferro, espere `3` e três blocos.

:::hint
Após calcular os pontos, inicie outra sequência. Teste primeiro o ar, depois zero pontos. No último caso monte a coluna.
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
if ore == "air":
    mc.message("ORE?")
elif points == 0:
    mc.message("NO")
else:
    mc.message(points)
    mc.fill(
        6, 0, -4, 6, points - 1, -4,
        "gold_block",
    )
```
:::
