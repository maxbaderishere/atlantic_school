**Дано** Пусть `a = True`, `b = False`, `c = False`. Сравни ответы для `a or b and c` и `(a or b) and c`.

**Результат** В чате по порядку `True` и `False`.

:::hint
В первой строке `and` сильнее `or`. Во второй сначала выполняется `or`.
:::

:::hint
```python
a = True
b = False
c = False
mc.message(a or b and c)
mc.message((a or b) and c)
```
:::
