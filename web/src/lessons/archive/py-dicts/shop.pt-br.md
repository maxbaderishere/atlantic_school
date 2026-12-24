Abra uma loja: um diamante custa 3 esmeraldas `"emerald"`. Para testar, pegue esmeraldas no jogo ou use `mc.give("emerald", 5)` e depois apague a linha.

O comando `mc.clear_inventory("emerald")` leva **todas** as esmeraldas e devolve quantas levou. Dê o troco! Se faltarem esmeraldas, não leve nada e diga quantas faltam.

:::hint
Confira o dinheiro primeiro: `bag.get("emerald", 0)`. O troco é `taken - price`. Não dá para entregar zero itens, então só dê o troco se for maior que zero.
:::

:::hint
```python
price = 3
bag = mc.get_inventory()
money = bag.get("emerald", 0)
if money >= price:
    taken = mc.clear_inventory(
        "emerald"
    )
    change = taken - price
    if change > 0:
        mc.give("emerald", change)
    mc.give("diamond")
    mc.message("Obrigado!")
else:
    need = price - money
    mc.message(f"Faltam {need}")
```
:::
