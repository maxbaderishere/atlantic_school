**Дано** Список `["stone", "sand", "glass"]`. Замени второй материал на `bricks`.

**Результат** На Y = 0 и Z = −7 выложи на X = 0, 1, 2 камень, кирпичи и стекло.

:::hint
Второй элемент имеет индекс 1.
:::

:::hint
```python
row = ["stone", "sand", "glass"]
row[1] = "bricks"
for x in range(len(row)):
    mc.place(x, 0, -7, row[x])
```
:::
