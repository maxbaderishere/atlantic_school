**Дано**

`lamp(x)` ставит `"oak_log"` в (x, 0, −4) и `"glowstone"` над ним. Передавай в неё X из цикла.

**Результат**

Четыре фонаря на X = 0, 3, 6 и 9.

:::hint
Номера повторов `range(4)` начинаются с нуля. Умножь номер на шаг.
:::

:::hint
```python
def lamp(x):
    mc.place(x, 0, -4, "oak_log")
    mc.place(x, 1, -4, "glowstone")


for i in range(4):
    lamp(i * 3)
```
:::
