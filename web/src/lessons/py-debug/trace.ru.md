**Дано** Дорога с двумя ошибками в расчётах. Добавь `print(x, x // 3)` в цикл для наблюдения.

```python
for x in range(1, 10):
    mc.place(x, -1, -4, "bricks")
    if x // 3 == 0:
        mc.place(
            x, 0, -4, "glowstone"
        )
```

**Результат** На Z = −4 уложи `bricks` на Y = −1 от X = 0 до 9. На Y = 0 поставь `glowstone` только на X = 0, 3, 6, 9.

:::hint
Проверь начало диапазона. Для кратности нужен остаток от деления.
:::

:::hint
```python
for x in range(10):
    print(x, x % 3)
    mc.place(x, -1, -4, "bricks")
    if x % 3 == 0:
        mc.place(
            x, 0, -4, "glowstone",
        )
```
:::
