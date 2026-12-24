**Дано** Печать на билете `"fox"`. Нужна `"owl"`. Сохрани в `valid`, годится ли печать.

**Результат** Отправь в чат `ENTER` при успехе или `CHECK` при отказе. Жди `CHECK`.

:::hint
В `if` достаточно имени переменной, которая уже хранит результат сравнения.
:::

:::hint
```python
stamp = "fox"
valid = stamp == "owl"
if valid:
    mc.message("ENTER")
else:
    mc.message("CHECK")
```
:::
