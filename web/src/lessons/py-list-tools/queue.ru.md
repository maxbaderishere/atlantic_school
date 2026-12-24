**Дано** Заказ `"stone glass bricks sand"`. Башня стоит на X = 0, Z = −8.

**Результат** Разбери заказ, вынимай первый блок и ставь снизу вверх от Y = 0. После каждого блока пиши в чат остаток заказа с подписью. Всего четыре сообщения, в конце только подпись.

:::hint
`while blocks` работает, пока список непуст. `pop(0)` укорачивает список. `mc.wait(1)` делает паузу на секунду.
:::

:::hint
```python
order = "stone glass bricks sand"
blocks = order.split()
y = 0
while blocks:
    block = blocks.pop(0)
    mc.place(0, y, -8, block)
    y += 1
    rest = ", ".join(blocks)
    mc.message(f"Осталось: {rest}")
    mc.wait(1)
```
:::
