Прочитай оба ключа. Ответ проверки можно хранить в переменной: `left_ok = left == "gold_block"`.

Сделай три ветки: оба верны — дверь открыта; верен один — «Один ключ подходит»; ни одного — «Закрыто».

:::hint
Сначала проверь `left_ok and right_ok`, потом `left_ok or right_ok`. В обратном порядке до двери дело не дойдёт.
:::

:::hint
```python
mc.fill(
    -12, 0, -16,
    -6, 3, -10,
    "deepslate_bricks",
    mode="hollow",
)
mc.fill(
    -9, 0, -10,
    -9, 1, -10, "iron_block",
)
mc.place(
    -9, 0, -13, "diamond_block",
)

left = mc.get_block(-12, 0, -4)
right = mc.get_block(-6, 0, -4)
left_ok = left == "gold_block"
right_ok = right == "emerald_block"
if left_ok and right_ok:
    mc.fill(
        -9, 0, -10,
        -9, 1, -10, "air",
    )
    mc.message("Открыто!")
elif left_ok or right_ok:
    mc.message("Один ключ подходит")
else:
    mc.message("Закрыто")
```
:::
