**Дано**

Счёт начинается с нуля. В `add(points)` попытка `score += points` вызывает `UnboundLocalError`. Перепиши функцию как `add(score, points)`. Прибавь 5, затем 10.

**Результат**

В чате итоговый счёт 15.

:::hint
Локальной переменной нужно начальное значение. Получи его параметром, верни сумму и обновляй внешний счёт после каждого вызова.
:::

:::hint
```python
def add(score, points):
    return score + points


score = 0
score = add(score, 5)
score = add(score, 10)
mc.message(f"Счёт: {score}")
```
:::
