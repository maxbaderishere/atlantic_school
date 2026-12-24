**Дано**

`".X..XX.X"`

**Результат**

Сосчитай все следы X циклом. В чат отправь `4`.

:::hint
Увеличивай счётчик только на X.
:::

:::hint
```python
hits = 0
for mark in ".X..XX.X":
    if mark == "X":
        hits += 1
mc.message(hits)
```
:::
