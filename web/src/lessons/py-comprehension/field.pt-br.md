Cada comando `place` é uma carta separada para o servidor. O `place_many` manda tudo **no mesmo envelope**. Ele recebe uma lista em que cada bloco também é uma lista: `[x, y, z, bloco]`.

Cubra de neve `"snow_block"` um campo 16 × 16: X de 0 a 15, Z de −32 a −17, Y = 0. Monte a lista e mande uma vez só.

:::hint
A compreensão aceita dois `for` seguidos: é um laço dentro do outro. Para o Z, use `range(-32, -16)`.
:::

:::hint
```python
blocks = [
    [x, 0, z, "snow_block"]
    for x in range(16)
    for z in range(-32, -16)
]
print(len(blocks))
mc.place_many(blocks)
```
:::
