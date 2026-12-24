**Дано** Подсчёт чётных номеров от 1 до 12.

```python
for n in range(1, 13):
    count = 0
    if n % 2 == 0:
        count += 1
mc.message(count)
```

**Результат** Найди потерю данных. Чат должен получить одно число `6`.

:::hint
При каждом входе в цикл посмотри с `print`, сколько осталось от предыдущей суммы.
:::

:::hint
```python
count = 0
for n in range(1, 13):
    if n % 2 == 0:
        count += 1
mc.message(count)
```
:::
