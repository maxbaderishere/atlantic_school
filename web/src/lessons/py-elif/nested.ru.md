Сканер отвечает «0» и на землю, и на пустое место. Сделай три разных ответа:

- пусто (`"air"`) — «Положи руду»;
- не руда — «Это не руда»;
- руда — построй столбик и напиши очки.

За один запуск приходит одно сообщение. Попробуй поставить `if` внутрь `else`.

:::hint
Сначала спроси, пусто ли. В `else` спроси, есть ли очки. Команды внутри второго условия сдвинуты уже на восемь пробелов.
:::

:::hint
```python
mc.fill(6, 0, -4, 6, 9, -4, "air")
ore = mc.get_block(3, 0, -4)
if ore == "coal_ore":
    points = 1
elif ore == "iron_ore":
    points = 3
elif ore == "diamond_ore":
    points = 10
else:
    points = 0

if ore == "air":
    mc.message("Положи руду")
else:
    if points == 0:
        mc.message("Это не руда")
    else:
        mc.message(points)
        mc.fill(
            6, 0, -4,
            6, points - 1, -4,
            "gold_block",
        )
```
:::
