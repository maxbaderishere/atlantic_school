**Дано**

`stamp(item, n=1, zone="A")` возвращает подпись в формате `A-1-ore`. Подпиши один `ore` для зоны C и пять `logs` для обычной зоны.

**Результат**

В чате `C-1-ore` и `A-5-logs`.

:::hint
В первом вызове пропусти количество, передав `zone="C"`. Удобно вернуть f-строку.
:::

:::hint
```python
def stamp(item, n=1, zone="A"):
    return f"{zone}-{n}-{item}"


mc.message(stamp("ore", zone="C"))
mc.message(stamp("logs", 5))
```
:::
