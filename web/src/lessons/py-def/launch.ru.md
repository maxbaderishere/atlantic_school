**Дано**

`platform()` кладёт квадрат `"iron_block"` от (1, 0, 1) до (3, 0, 3). `core()` ставит `"diamond_block"` над центром.

**Результат**

Один вызов `launch()` строит площадку и ядро, потом пишет `ONLINE` в чат.

:::hint
Из тела `launch` вызывай обе функции по имени со скобками. Сначала опиши все три функции.
:::

:::hint
```python
def platform():
    mc.fill(
        1, 0, 1, 3, 0, 3,
        "iron_block"
    )


def core():
    block = "diamond_block"
    mc.place(2, 1, 2, block)


def launch():
    platform()
    core()
    mc.message("ONLINE")


launch()
```
:::
