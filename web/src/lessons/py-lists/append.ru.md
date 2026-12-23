Метод `append` добавляет значение в конец списка.

Начни с пустого списка `found = []`. Пройди по столбу снизу вверх, Y от 0 до 3, и сложи в `found` названия всех блоков. Потом построй копию столба на X = 3.

:::hint
Сначала один цикл собирает: `found.append(block)`. Второй цикл, уже после него, строит из `found`.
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
