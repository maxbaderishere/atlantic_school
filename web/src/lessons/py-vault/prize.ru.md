**Дано** Прочитай через `mc.get_block` левый ключ в (−12, 0, −4) и правый в (−6, 0, −4). Слева нужен `gold_block`, справа `emerald_block`. Создай дверь `iron_block` от (−9, 0, −10) до (−9, 1, −10).

**Результат** Только при двух верных ключах замени дверь на `air`, выдай алмаз через `mc.give("diamond")` и включи `entity.player.levelup`. Иначе нужен гром `entity.lightning_bolt.thunder`. В чат сообщи, открыто ли, верен один ключ или ни одного. Без ключей жди гром и закрытую дверь.

:::hint
Выбери гром заранее. При победе замени название звука. После всех веток вызови `mc.play_sound(-9, 0, -4, sound)`, чтобы проиграть звук между ключами.
:::

:::hint
```python
mc.fill(
    -9, 0, -10,
    -9, 1, -10, "iron_block",
)
left = mc.get_block(-12, 0, -4)
right = mc.get_block(-6, 0, -4)
left_ok = left == "gold_block"
right_ok = right == "emerald_block"
sound = (
    "entity.lightning_bolt.thunder"
)
if left_ok and right_ok:
    mc.fill(
        -9, 0, -10,
        -9, 1, -10, "air",
    )
    mc.message("OPEN")
    mc.give("diamond")
    sound = "entity.player.levelup"
elif left_ok or right_ok:
    mc.message("ONE")
else:
    mc.message("CLOSED")
mc.play_sound(-9, 0, -4, sound)
```
:::
