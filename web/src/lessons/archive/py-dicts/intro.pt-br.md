Na lista procuramos pelo número. No **dicionário**, pelo nome, como em um dicionário de papel. Cada par tem uma chave e um valor, separados por dois-pontos.

```python
prices = {
    "bread": 1,
    "torch": 2,
    "diamond": 10,
}
print(prices["torch"])
prices["apple"] = 3
print(prices.get("dirt", 0))
```

- `prices["torch"]` é o preço da tocha.
- `prices["apple"] = 3` acrescenta ou troca.
- `prices.get("dirt", 0)` é o preço ou, se a chave não existir, 0.

O comando `mc.get_inventory()` devolve justamente um dicionário: o nome do item e quantos você tem.
