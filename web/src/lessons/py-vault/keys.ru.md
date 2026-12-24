**Дано** Построй пустую внутри комнату `deepslate_bricks` от (−12, 0, −16) до (−6, 3, −10) с `mode="hollow"`. Прочитай через `mc.get_block` левый ключ в (−12, 0, −4) и правый в (−6, 0, −4). Слева нужен `gold_block`, справа `emerald_block`.

**Результат** При двух верных ключах сделай проход воздухом от (−9, 0, −10) до (−9, 1, −10). В чат напиши словами, открыто ли, подходит один ключ или оба неверны. Пустые клетки дают отказ.

:::hint
Запомни два результата сравнения. Сначала проверь оба вместе, затем хотя бы один.
:::

:::hint
```python
mc.fill(
    -12, 0, -16,
    -6, 3, -10,
    "deepslate_bricks",
    mode="hollow",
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
    mc.message("OPEN")
elif left_ok or right_ok:
    mc.message("ONE")
else:
    mc.message("CLOSED")
```
:::
