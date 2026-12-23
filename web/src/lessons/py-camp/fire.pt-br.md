Acenda uma fogueira `"campfire"` a três passos da entrada.

Agora o teste do projeto: troque `x` por 6 e execute. Tudo mudou de lugar? Depois tente `size = 9`. Se algo ficou para trás, procure um comando com número pronto.

:::hint
A fogueira fica em frente à entrada, então o X dela também é `door`. Só o Z muda.
:::

:::hint
```python
x = -10
z = -14
size = 7
last = size - 1
door = x + size // 2
mc.message("Camp!")
mc.fill(
    x, -1, z,
    x + last, -1, z + last,
    "oak_planks",
)
mc.fill(
    x, 0, z,
    x + last, 3, z + last,
    "spruce_planks", mode="hollow",
)
mc.fill(
    door, 0, z + last,
    door, 1, z + last,
    "air",
)
mc.place(
    door, 0, z + last + 3,
    "campfire",
)
```
:::
