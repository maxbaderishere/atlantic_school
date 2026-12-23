Друг написал счётчик очков, но Python ругается: `UnboundLocalError`.

```python
score = 0


def add(points):
    score += points


add(5)
```

Внутри функции `score` — другая, локальная переменная, и в ней ещё пусто. Пусть функция получает старый счёт и **возвращает** новый: `add(score, points)`.

Прибавь 5, потом 10 и отправь счёт в чат.

:::hint
Ответ функции нужно сохранить: `score = add(score, 5)`. Если просто вызвать `add(score, 5)`, новый счёт потеряется.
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
