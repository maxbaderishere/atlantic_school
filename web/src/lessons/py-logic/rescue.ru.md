**Дано** Погода плохая (`clear = False`), топливо есть (`fuel = 8`), поступил вызов (`sos = True`). Обычный рейс требует ясную погоду и 5 единиц топлива. При SOS достаточно 3 независимо от погоды.

**Результат** В чат отправь `FLY` при разрешении или `LAND` при отказе. Жди `FLY`.

:::hint
Две разные пары условий соедини через `or`.
:::

:::hint
```python
clear = False
fuel = 8
sos = True
if ((clear and fuel >= 5)
        or (sos and fuel >= 3)):
    mc.message("FLY")
else:
    mc.message("LAND")
```
:::
