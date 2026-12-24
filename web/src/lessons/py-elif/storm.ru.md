**Дано** Ветер 23 м/с. От 10 м/с нужна куртка, от 20 нужен дом, от 30 нужен бункер. Ниже 10 можно гулять.

**Результат** Напиши в чат ровно один совет из `WALK`, `COAT`, `HOUSE`, `BUNKER`. Для 23 нужен `HOUSE`.

:::hint
Проверяй сначала наибольший порог.
:::

:::hint
```python
wind = 23
if wind >= 30:
    mc.message("BUNKER")
elif wind >= 20:
    mc.message("HOUSE")
elif wind >= 10:
    mc.message("COAT")
else:
    mc.message("WALK")
```
:::
