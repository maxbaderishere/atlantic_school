**Дано** Счётчик билетной кассы.

```python
tickets = "5"
for n in range(tickets):
    mc.message(n + 1)
```

**Результат** Исправь тип, чтобы чат получил пять отдельных номеров от 1 до 5.

:::hint
`range` ждёт целое число. Меняй аргумент в месте вызова.
:::

:::hint
```python
tickets = "5"
for n in range(int(tickets)):
    mc.message(n + 1)
```
:::
