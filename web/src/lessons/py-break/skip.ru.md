**Дано** Дорога `stone` на X = 0…14, Y = −1, Z = −4. Замени камень на `glass` при X = 3 и 6 и на `magma_block` при X = 9.

**Результат** Построй дорогу и прочитай её с X = 0. Ставь `torch` на Y = 0 над камнем, пропуская стекло. На магме остановись. Факелы займут X = 0, 1, 2, 4, 5, 7, 8.

:::hint
Магма требует `break`, стекло требует `continue`.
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
