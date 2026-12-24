**Дано** Очки `[7, 12, 4, 9]`.

**Результат** Отсортируй по убыванию и отправь три лучших результата в чат по одному. Ждём 12, 9, 7.

:::hint
Укажи `reverse=True` в `sorted`, затем возьми срез.
:::

:::hint
```python
scores = [7, 12, 4, 9]
top = sorted(scores, reverse=True)
for score in top[:3]:
    mc.message(score)
```
:::
