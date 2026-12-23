Сделай станок: он видит шерсть и ставит в точку (5, 0, −4) **бетон того же цвета**. Бетон называется так же, только с `_concrete` на конце.

Перебирать все 16 цветов через `if` не нужно. Проверь три цвета и камень.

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
