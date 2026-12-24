**Дано**

У диспетчера `left = "red_wool"` и `right = "blue_wool"`. Обменяй значения перед установкой блоков.

**Результат**

В точке (−2, 0, −6) синяя шерсть, в (2, 0, −6) красная.

:::hint
Положи старое значение `left` в `temp`. Верни его в `right` в конце обмена.
:::

:::hint
```python
left = "red_wool"
right = "blue_wool"
temp = left
left = right
right = temp
mc.place(-2, 0, -6, left)
mc.place(2, 0, -6, right)
```
:::
