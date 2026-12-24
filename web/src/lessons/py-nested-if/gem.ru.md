**Дано** Прочитай `mc.get_block(4, 0, -7)`. Для проверки оставь клетку пустой. Если она занята, узнай, лежит ли там `diamond_block`.

**Результат** В чате `AIR` при пустой клетке, `WIN` при алмазном блоке и `MISS` при другом блоке. Жди `AIR`.

:::hint
Вложенный `if` можно поставить и в `else`.
:::

:::hint
```python
b = mc.get_block(4, 0, -7)
if b == "air":
    mc.message("AIR")
else:
    if b == "diamond_block":
        mc.message("WIN")
    else:
        mc.message("MISS")
```
:::
