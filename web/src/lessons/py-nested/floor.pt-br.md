Troque a grama por um piso 6 × 6 de concreto branco `"white_concrete"`: X de 0 a 5, Z de −12 a −7, Y = −1.

Use dois laços e um só comando `place`. Observe no mundo a ordem em que os blocos aparecem.

:::hint
Para o Z, use `range(-12, -6)`: o fim não entra na contagem. O comando `place` tem oito espaços de recuo.
:::

:::hint
```python
for x in range(6):
    for z in range(-12, -6):
        mc.place(
            x, -1, z,
            "white_concrete",
        )
```
:::
