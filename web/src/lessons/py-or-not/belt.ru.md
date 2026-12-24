**Дано** Материал `"stone"`. Лента принимает всё, кроме `"sand"` и `"gravel"`.

**Результат** В (1, 0, −6) поставь `lime_wool` для принятого материала или `red_wool` для отказа. Жди салатовый сигнал.

:::hint
Собери запреты с `or` внутри скобок и примени `not` ко всей проверке.
:::

:::hint
```python
b = "stone"
if not (b == "sand" or
        b == "gravel"):
    block = "lime_wool"
else:
    block = "red_wool"
mc.place(1, 0, -6, block)
```
:::
