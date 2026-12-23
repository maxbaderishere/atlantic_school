Составь словарь цен: хлеб — 1, факел — 2, алмаз — 10. Посчитай, сколько стоит всё в инвентаре.

В рюкзаке может лежать что угодно. Предмет без цены стоит 0 и не должен ломать программу.

:::hint
Для каждого предмета: `prices.get(item, 0) * count`. Складывай в «копилку» `total`.
:::

:::hint
```python
mc.give("torch", 5)
mc.give("bread", 2)
prices = {
    "bread": 1,
    "torch": 2,
    "diamond": 10,
}
bag = mc.get_inventory()
total = 0
for item, count in bag.items():
    price = prices.get(item, 0)
    total += price * count
mc.message(f"Всего: {total}")
```
:::
