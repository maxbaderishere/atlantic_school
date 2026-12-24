**Дано** Проверь через `mc.get_block` блок в (3, 0, −8). Напиши `is_treasure(block)`, которая принимает за сокровище только `gold_block`, `diamond_block` и `emerald_block`.

**Результат** По ответу функции сообщи в чат, найдено ли сокровище. Испытай золото и пустую клетку. Получатся противоположные ответы.

:::hint
Собери имена в список и верни результат проверки `block in treasures`.
:::

:::hint
```python
def is_treasure(block):
    treasures = [
        "gold_block",
        "diamond_block",
        "emerald_block",
    ]
    return block in treasures


block = mc.get_block(3, 0, -8)
if is_treasure(block):
    mc.message("YES")
else:
    mc.message("NO")
```
:::
