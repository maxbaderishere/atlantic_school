**Дано** Сейчас 23 часа. Патруль выходит в 22 часа и заканчивает смену ровно в 6 утра. В выходной (`holiday = True`) патруля нет.

**Результат** В (2, 0, −9) поставь `glowstone` при патруле, иначе `stone`. Жди камень.

:::hint
У ночи две части по разные стороны полуночи. Проверку выходного примени к обеим.
:::

:::hint
```python
h = 23
holiday = True
night = h >= 22 or h < 6
if night and not holiday:
    block = "glowstone"
else:
    block = "stone"
mc.place(2, 0, -9, block)
```
:::
