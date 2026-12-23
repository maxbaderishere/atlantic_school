A estrada tem janelinhas de vidro `"glass"`. A tocha tapa a vista, então pule esses pontos, mas continue andando.

Em quais X haverá tochas? Preveja todos.

:::hint
Acrescente uma segunda condição com `continue`. Com `break`, o caminho acabaria no primeiro vidro.
:::

:::hint
```python
mc.fill(0, 0, -4, 14, 0, -4, "air")
mc.fill(
    0, -1, -4,
    14, -1, -4, "stone",
)
mc.place(3, -1, -4, "glass")
mc.place(6, -1, -4, "glass")
mc.place(9, -1, -4, "magma_block")

for x in range(15):
    road = mc.get_block(x, -1, -4)
    if road == "magma_block":
        break
    if road == "glass":
        continue
    mc.place(x, 0, -4, "torch")
```
:::
