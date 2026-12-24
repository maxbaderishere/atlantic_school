**Дано** В сейфе сигнализация включена (`armed = True`). Прочитай `mc.get_block(0, 0, -3)`. Для проверки оставь клетку пустой. Датчик видит пропажу, если нет `gold_block`.

**Результат** При пропаже с включённой охраной поставь `red_wool` в (1, 0, −3) и отправь `ALARM` в чат. Иначе ставь `lime_wool` и пиши `OK`. Жди красный блок и тревогу.

:::hint
Вынеси проверку пропажи в переменную `missing`. Включай сигнал только при выполнении двух условий.
:::

:::hint
```python
armed = True
b = mc.get_block(0, 0, -3)
missing = b != "gold_block"
if armed and missing:
    mc.place(1, 0, -3, "red_wool")
    mc.message("ALARM")
else:
    mc.place(1, 0, -3, "lime_wool")
    mc.message("OK")
```
:::
