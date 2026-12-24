**Дано** Выложи `stone` на X = 0…14, Y = −1, Z = −4. Поставь вместо камня `magma_block` на X = 9.

**Результат** С X = 0 читай покрытие. Ставь над ним факелы `torch` на Y = 0. Перед магмой выйди через `break`. Факелы займут X от 0 до 8.

:::hint
Проверяй блок на один ниже места установки.
:::

:::hint
```python
mc.fill(0, 0, -4, 14, 0, -4, "air")
mc.fill(
    0, -1, -4, 14, -1, -4, "stone"
)
mc.place(9, -1, -4, "magma_block")
for x in range(15):
    road = mc.get_block(x, -1, -4)
    if road == "magma_block":
        break
    mc.place(x, 0, -4, "torch")
```
:::
