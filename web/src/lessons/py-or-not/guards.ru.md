**Дано** Обе смены пусты. Запиши `day = False` и `night = False`. Есть ли смена на посту? Нужна ли подмена, если нет ни одной?

**Результат** Отправь в чат ответы по порядку, `False` и `True`.

:::hint
Сохрани результат `or` в переменной. Второй ответ будет его отрицанием.
:::

:::hint
```python
day = False
night = False
staffed = day or night
mc.message(staffed)
mc.message(not staffed)
```
:::
