**Дано** Билеты `"A B A C"`.

**Результат** Разбери строку. Удали первое `A` через `remove`. Пришли в чат одно сообщение `B A C`.

:::hint
Склей остаток через один пробел.
:::

:::hint
```python
tickets = "A B A C".split()
tickets.remove("A")
mc.message(" ".join(tickets))
```
:::
