Программа выдаёт тебе факелы и хлеб. Напиши в чат, что лежит в инвентаре, по строчке на предмет: `torch: 5`.

Ключ и значение сразу даёт цикл `for item, count in bag.items()`.

:::hint
Внутри цикла — одно сообщение с `f"{item}: {count}"`.
:::

:::hint
```python
mc.give("torch", 5)
mc.give("bread", 2)
bag = mc.get_inventory()
for item, count in bag.items():
    mc.message(f"{item}: {count}")
```
:::
