O programa entrega tochas e pão. Escreva no chat o que há no inventário, uma linha para cada item: `torch: 5`.

O laço `for item, count in bag.items()` dá a chave e o valor ao mesmo tempo.

:::hint
Dentro do laço, basta uma mensagem com `f"{item}: {count}"`.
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
