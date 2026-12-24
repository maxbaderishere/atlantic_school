**Дано** На X = 0, Z = −4 заполни воздухом `air` высоты 0…20. На Y = 0…6 построй башню из `bricks`.

**Результат** Снизу ищи первый `air` через `mc.get_block` и `while`. Поставь там `gold_block`. Для этой башни получится Y = 7.

:::hint
Прочитай первый блок до цикла. После подъёма читай новый блок.
:::

:::hint
```python
mc.fill(0, 0, -4, 0, 20, -4, "air")
mc.fill(
    0, 0, -4,
    0, 6, -4, "bricks",
)

y = 0
block = mc.get_block(0, y, -4)
while block != "air":
    y += 1
    block = mc.get_block(0, y, -4)
mc.place(0, y, -4, "gold_block")
```
:::
