**Дано**

Положи `red_wool` в (3, 0, −4). Прочитай материал из мира.

**Результат**

В (5, 0, −4) поставь бетон того же цвета, здесь `red_concrete`. Для любого блока без окончания `_wool` оставь воздух.

:::hint
`name.replace("_wool", "_concrete")` отдаст новое название. Делай это только внутри проверки на шерсть.
:::

:::hint
```python
name = mc.get_block(3, 0, -4)
mc.place(5, 0, -4, "air")
if name.endswith("_wool"):
    new = name.replace(
        "_wool", "_concrete",
    )
    mc.place(5, 0, -4, new)
    mc.message(new)
else:
    mc.message("Это не шерсть")
```
:::
