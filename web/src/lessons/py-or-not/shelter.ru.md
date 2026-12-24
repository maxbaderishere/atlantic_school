**Дано** Сейчас дождь, `weather = "rain"`. При дожде или снеге (`"snow"`) укройся под крышей.

**Результат** В чате `ROOF` для дождя и снега, иначе `SKY`. Жди `ROOF`.

:::hint
Сравни погоду с каждым словом отдельно.
:::

:::hint
```python
weather = "rain"
if (weather == "rain" or
        weather == "snow"):
    mc.message("ROOF")
else:
    mc.message("SKY")
```
:::
