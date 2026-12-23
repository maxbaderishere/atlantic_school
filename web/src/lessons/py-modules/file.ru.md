Нажми «Новый файл» рядом с вкладкой `main.py` и назови его `builder.py`. Перенеси туда функцию `lamp`.

В `main.py` подключи модуль и построй три фонаря: X = 0, 4 и 8.

:::hint
Если Python пишет `ModuleNotFoundError`, сравни имя файла и имя после `import` буква за буквой.
:::

:::hint
```python
# builder.py
import atlantic_school as mc


def lamp(x):
    mc.place(x, 0, -4, "oak_log")
    mc.place(x, 1, -4, "glowstone")
```

```python
# main.py
import builder

for x in range(0, 9, 4):
    builder.lamp(x)
```
:::
