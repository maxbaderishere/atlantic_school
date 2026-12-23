Есть 20 кирпичей на 3 одинаковые башни. Узнай высоту башни `height` и остаток `left`.

Старую программу можно стереть. Построй башни из `"bricks"` на X = 0, 3 и 6, Z = −8. Остаток выложи рядом золотом, с X = 9.

:::hint
Высота — это `bricks // 3`, остаток — `bricks % 3`. Верхний кирпич стоит на `height - 1`: счёт опять с нуля.
:::

:::hint
```python
bricks = 20
height = bricks // 3
left = bricks % 3
top = height - 1
mc.fill(
    0, 0, -8,
    0, top, -8, "bricks",
)
mc.fill(
    3, 0, -8,
    3, top, -8, "bricks",
)
mc.fill(
    6, 0, -8,
    6, top, -8, "bricks",
)
mc.fill(
    9, 0, -8,
    8 + left, 0, -8,
    "gold_block",
)
```
:::
