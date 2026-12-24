**Дано**

Две функции `left()` и `right()` посылают `L` и `R` в чат. Маршрут задан строкой `"LRRL"`.

**Результат**

Пройди по буквам и вызови нужную функцию для каждой. В чате четыре сообщения `L`, `R`, `R`, `L`.

:::hint
В теле цикла выбирай вызов через `if` и `else`.
:::

:::hint
```python
def left():
    mc.message("L")


def right():
    mc.message("R")


for turn in "LRRL":
    if turn == "L":
        left()
    else:
        right()
```
:::
