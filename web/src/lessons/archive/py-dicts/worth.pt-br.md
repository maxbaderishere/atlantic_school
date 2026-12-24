Faça um dicionário de preços: pão, 1; tocha, 2; diamante, 10. Calcule quanto vale tudo no inventário.

Pode haver qualquer coisa na mochila. Um item sem preço vale 0 e não pode quebrar o programa.

:::hint
Para cada item: `prices.get(item, 0) * count`. Some no cofrinho `total`.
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
mc.message(f"Total: {total}")
```
:::
