**Дано** Поставь `red_wool`, `yellow_wool`, `lime_wool` и `blue_wool` на X = 0, Z = −4 снизу вверх от Y = 0.

**Результат** Считай четыре блока снизу вверх через `mc.get_block` и сохрани в пустой список через `append`. Построй такой же столб на X = 3, Z = −4.

:::hint
Раздели программу на три цикла. Построй образец, прочитай его и выложи копию.
:::

:::hint
```python
colors = [
    "red_wool",
    "yellow_wool",
    "lime_wool",
    "blue_wool",
]
for y in range(len(colors)):
    mc.place(0, y, -4, colors[y])

found = []
for y in range(4):
    block = mc.get_block(0, y, -4)
    found.append(block)
print(found)

for y in range(len(found)):
    mc.place(3, y, -4, found[y])
```
:::
