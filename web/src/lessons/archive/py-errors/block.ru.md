В названии опечатка:

```python
mc.place(0, 0, -4, "stome")
```

Запусти и найди название ошибки. Теперь поймай её: если такого блока нет, пусть программа поставит обычный камень и напишет об этом в чат.

Ошибки Minecraft лежат в `mc.errors`.

:::hint
Ветка называется `except mc.errors.UnknownBlockError:`. Опечатку не исправляй: мы проверяем, что программа с ней справится.
:::

:::hint
```python
block = "stome"
try:
    mc.place(0, 0, -4, block)
except mc.errors.UnknownBlockError:
    mc.message(f"Нет {block}")
    mc.place(0, 0, -4, "stone")
```
:::
