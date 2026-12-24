**Дано**

`paint(x, color)` получает число и слово `"red"`, `"lime"` или `"blue"`. Добавь к цвету `"_wool"` в самой функции.

**Результат**

На Y = 0, Z = 7 стоят красная, зелёная и синяя шерсть при X = 0, 1 и 2 соответственно.

:::hint
`color + "_wool"` можно передать прямо в `mc.place`.
:::

:::hint
```python
def paint(x, color):
    block = color + "_wool"
    mc.place(x, 0, 7, block)


paint(0, "red")
paint(1, "lime")
paint(2, "blue")
```
:::
