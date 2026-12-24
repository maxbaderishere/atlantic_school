Открой магазин: алмаз стоит 3 изумруда `"emerald"`. Для проверки возьми изумруды в игре или командой `mc.give("emerald", 5)`, а потом сотри её.

Команда `mc.clear_inventory("emerald")` забирает **все** изумруды и возвращает, сколько забрала. Отдай сдачу! Если изумрудов мало, ничего не забирай и скажи, сколько не хватает.

:::hint
Сначала проверь деньги: `bag.get("emerald", 0)`. Сдача — `taken - price`. Ноль предметов выдать нельзя, поэтому сдачу давай, только если она больше нуля.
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
    mc.message("Спасибо!")
else:
    need = price - money
    mc.message(f"Мало, ещё {need}")
```
:::
