**Дано** Неверное условие `key == "sun" or "moon"` пускает даже с `key = "star"`. Исправь его. Принимаются только `"sun"` и `"moon"`.

**Результат** При отказе отправь в чат `DENIED`, иначе `OK`. Для `"star"` жди `DENIED`.

:::hint
Справа от `or` нужна проверка ключа, иначе непустая строка всегда даст проход.
:::

:::hint
```python
key = "star"
if key == "sun" or key == "moon":
    mc.message("OK")
else:
    mc.message("DENIED")
```
:::
