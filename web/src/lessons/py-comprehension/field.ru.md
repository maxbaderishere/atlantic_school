**Дано** Поле 16 × 16 на Y = 0. X от 0 до 15, Z от −32 до −17.

**Результат** Списочным выражением подготовь 256 блоков `snow_block`. Уложи их одним вызовом `mc.place_many`.

:::hint
Два `for` подряд в выражении работают как вложенные циклы.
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
