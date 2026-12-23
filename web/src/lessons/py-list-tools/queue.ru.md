Теперь строим башню из очереди. Вынимай блок из начала списка, ставь его на вершину и пиши в чат, что ещё осталось. Пауза — секунда. Башня стоит на X = 0, Z = −8.

Цикл идёт, пока список не пуст. Пустой список для Python — это «нет», поэтому хватит `while blocks:`.

:::hint
`block = blocks.pop(0)` и вынимает, и отдаёт. Что осталось, покажет `", ".join(blocks)`. Перед ним поставь слово, чтобы сообщение не вышло пустым.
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
