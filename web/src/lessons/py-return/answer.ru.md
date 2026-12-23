Функция может отвечать `True` или `False`. Напиши `is_treasure(block)`: сокровище — это золото, алмаз или изумруд.

Проверь блок в точке (3, 0, −8), который поставишь рукой. Условие станет читаться как фраза: `if is_treasure(block):`.

:::hint
Положи названия в список и верни ответ проверки: `return block in treasures`. Отдельный `if` не нужен.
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
    mc.message("Сокровище!")
else:
    mc.message("Обычный блок")
```
:::
