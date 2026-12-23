Составь список из четырёх цветов: красный `"red_wool"`, жёлтый `"yellow_wool"`, зелёный `"lime_wool"`, синий `"blue_wool"`.

Построй из них столб в точке X = 0, Z = −4: первый цвет внизу. Потом добавь в список пятый цвет. Нужно ли менять цикл?

:::hint
Номер цвета и есть высота: `for y in range(len(colors))`, а блок — `colors[y]`.
:::

:::hint
```python
colors = [
    "red_wool",
    "yellow_wool",
    "lime_wool",
    "blue_wool",
]
for y in range(len(colors)):
    mc.place(0, y, -4, colors[y])
```
:::
