**Дано** Код подсветки работает. Вынеси длину и шаг в `length` и `step`, убери отладочный `print`, поясни назначение подсветки комментарием после `#`.

```python
for i in range(10):
    print(i)
    mc.place(i, -1, -4, "bricks")
    if i % 3 == 0:
        mc.place(
            i, 0, -4, "glowstone"
        )
```

**Результат** Сохрани десять плиток и четыре фонаря в указанных местах. Посчитай фонари и отправь один итог `4` в чат.

:::hint
Увеличивай счётчик только в ветке установки фонаря.
:::

:::hint
```python
length = 10
step = 3
lights = 0
# Guide walkers at night
for x in range(length):
    mc.place(x, -1, -4, "bricks")
    if x % step == 0:
        mc.place(
            x, 0, -4, "glowstone"
        )
        lights += 1
mc.message(lights)
```
:::
