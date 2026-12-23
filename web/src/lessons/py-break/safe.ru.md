У цикла тоже бывает `else`. Он срабатывает, когда цикл дошёл до конца **без** `break`.

Пусть программа пишет «Дальше магма!», если пришлось остановиться, и «Дорога безопасна», если дошли до конца. Проверь оба случая: сотри строчку с магмой и запусти снова.

:::hint
`else` пишется на одном уровне с `for`, а не с `if`. Первое сообщение ставь прямо перед `break`.
:::

:::hint
```python
mc.fill(0, 0, -4, 14, 0, -4, "air")
mc.fill(
    0, -1, -4,
    14, -1, -4, "stone",
)
mc.place(3, -1, -4, "glass")
mc.place(6, -1, -4, "glass")
mc.place(9, -1, -4, "magma_block")

for x in range(15):
    road = mc.get_block(x, -1, -4)
    if road == "magma_block":
        mc.message("Дальше магма!")
        break
    if road == "glass":
        continue
    mc.place(x, 0, -4, "torch")
else:
    mc.message("Дорога безопасна")
```
:::
