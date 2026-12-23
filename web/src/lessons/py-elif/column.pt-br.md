Mostre os pontos com uma construção: uma coluna de ouro em X = 6, Z = −4, com `points` blocos de altura.

Sem pontos, não há coluna. Teste com terra e com diamante.

:::hint
Faça uma condição **separada** embaixo: `if points > 0`. O bloco de cima fica em `points - 1`.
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
mc.message(points)
if points > 0:
    mc.fill(
        6, 0, -4,
        6, points - 1, -4,
        "gold_block",
    )
```
:::
