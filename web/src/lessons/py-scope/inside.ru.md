В программе урока высота `height` живёт внутри `lamp`. Допиши в конец `mc.message(height)` и запусти. Прочитай ошибку.

Исправь так, чтобы функция **сообщала** свою высоту: пусть она вернёт `height`, а ты положишь ответ в переменную и отправишь в чат.

:::hint
Последняя строчка функции — `return height`. При вызове: `size = lamp(0)`.
:::

:::hint
```python
def lamp(x):
    height = 3
    mc.fill(
        x, 0, -4,
        x, height - 1, -4,
        "oak_log",
    )
    mc.place(
        x, height, -4, "glowstone",
    )
    return height


size = lamp(0)
mc.message(size)
```
:::
