**Дано** Линия метро записана строкой `"A-B--C-D"`. Каждый символ занимает одну клетку на X от 0, Y = 0 и Z = −12. Функция `tile(ch)` возвращает `iron_block` для тире и `gold_block` для станции-буквы.

**Результат** Функция `metro(line)` строит линию и возвращает число станций. В чат придёт `4`, золото окажется на X = 0, 2, 5, 7.

:::hint
Сохраняй результат `tile`. Используй его и для постройки, и для счётчика.
:::

:::hint
```python
def tile(ch):
    if ch == "-":
        return "iron_block"
    return "gold_block"


def metro(line):
    count = 0
    for x in range(len(line)):
        b = tile(line[x])
        mc.place(x, 0, -12, b)
        if b == "gold_block":
            count += 1
    return count


mc.message(metro("A-B--C-D"))
```
:::
