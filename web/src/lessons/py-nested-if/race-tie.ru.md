**Дано** У гонщиков A и B по 8 очков. При равенстве выигрывает тот, кто быстрее. A бежал 17 секунд, B бежал 16.

**Результат** В чате `WIN-A` или `WIN-B` для победителя по очкам или по времени. При полном равенстве `TIE`. Жди `WIN-B`.

:::hint
Сравни время только в ветке равенства очков.
:::

:::hint
```python
a = 8
b = 8
ta = 17
tb = 16
if a == b:
    if ta < tb:
        mc.message("WIN-A")
    elif tb < ta:
        mc.message("WIN-B")
    else:
        mc.message("TIE")
elif a > b:
    mc.message("WIN-A")
else:
    mc.message("WIN-B")
```
:::
