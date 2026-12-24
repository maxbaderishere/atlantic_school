**Дано** Из двух видов блоков сделай две полосы на Y = 0. Длина каждой 4, X от 0 до 3.

**Результат** На Z = −13 положи `iron_block`, на Z = −15 положи `oak_planks`. Обе полосы строй одним циклом.

:::hint
Внутри цикла поставь две команды с одним X и разными Z.
:::

:::hint
```python
iron = "iron_block"
wood = "oak_planks"
for x in range(4):
    mc.place(x, 0, -13, iron)
    mc.place(x, 0, -15, wood)
```
:::
