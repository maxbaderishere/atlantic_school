**Дано**

`word = "Шалаш"`

**Результат**

Если слово читается одинаково в обе стороны без учёта регистра, поставь `emerald_block` в (0, 0, −8). Иначе поставь `red_wool`.

:::hint
Сделай все буквы маленькими: `word = word.lower()`. Потом сравни `word` и `word[::-1]`.
:::

:::hint
```python
word = "Шалаш"
word = word.lower()
if word == word[::-1]:
    block = "emerald_block"
else:
    block = "red_wool"
mc.place(0, 0, -8, block)
```
:::
