**Дано**

Встань на траву. Запиши `pos = mc.get_player_pos()` и `x, y, z, yaw, pitch = pos`. Последние два числа задают поворот головы.

**Результат**

Сообщи X в чат с округлением до одного знака. Положи `"gold_block"` под ноги. При X = −2.53 в чате будет −2.5, блок окажется на X = −3.

:::hint
`round(x, 1)` округляет для сообщения. Для блока возьми исходные X и Z и вычти 1 из Y.
:::

:::hint
```python
pos = mc.get_player_pos()
x, y, z, yaw, pitch = pos
near = round(x, 1)
mc.message("X = " + str(near))
mc.place(x, y - 1, z, "gold_block")
```
:::
