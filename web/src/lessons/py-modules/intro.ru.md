Программа растёт, и искать в ней становится трудно. Функции можно переложить в отдельный файл. Такой файл называется **модуль**.

Файл `builder.py`:

```python
import atlantic_school as mc


def lamp(x):
    mc.place(x, 0, -4, "oak_log")
    mc.place(x, 1, -4, "glowstone")
```

Файл `main.py`:

```python
import builder

builder.lamp(0)
```

- `import builder` — подключить файл. Имя пишется без `.py`.
- `builder.lamp` — «возьми `lamp` из `builder`».
- «Старт» всегда запускает `main.py`.

В своём модуле `mc` нужно подключить самому, поэтому там первая строчка. В `main.py` это делает редактор.
