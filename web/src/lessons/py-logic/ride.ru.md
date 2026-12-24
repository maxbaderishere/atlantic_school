**Дано** У гостя билет (`ticket = True`), абонемента нет (`card = False`). Рост 125 см. Нужен билет или абонемент и в любом случае рост от 130 см.

**Результат** В чате `YES` или `NO`. Жди `NO`. Повтори с ростом 130.

:::hint
Объедини два документа в скобках.
:::

:::hint
```python
ticket = True
card = False
h = 125
if (ticket or card) and h >= 130:
    mc.message("YES")
else:
    mc.message("NO")
```
:::
