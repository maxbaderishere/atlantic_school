**Дано** У команды цвет `"Blue"`, в заявке записано `"blue"`. Сравни именно текст.

**Результат** Отправь в чат цвет команды, цвет в заявке и результат сравнения отдельными сообщениями. Жди `Blue`, `blue`, `False`.

:::hint
Заглавная и строчная буквы для Python разные.
:::

:::hint
```python
team = "Blue"
entry = "blue"
mc.message(team)
mc.message(entry)
mc.message(team == entry)
```
:::
