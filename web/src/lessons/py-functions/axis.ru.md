**Дано**

Функция `treasure(x, z)` ставит `"gold_block"` на земле. Отметь точки с X = 2, Z = −6 и X = −6, Z = 2.

**Результат**

Два золота в разных местах. Высота обоих равна нулю.

:::hint
Внутри `mc.place` вставь Y между переданными аргументами.
:::

:::hint
```python
def treasure(x, z):
    mc.place(x, 0, z, "gold_block")


treasure(2, -6)
treasure(-6, 2)
```
:::
