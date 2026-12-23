Добавь игре характер. За победу выдай алмаз: `mc.give("diamond")`. Для каждого ответа выбери звук:

- победа — `"entity.player.levelup"`;
- тревога — `"entity.lightning_bolt.thunder"`.

Звук включает команда `mc.play_sound(x, y, z, звук)`. Играй его там, где стоит игрок.

:::hint
Название звука зависит от ветки, а место одно. Положи название в переменную `sound`, а команду `play_sound` напиши один раз, после всех веток.
:::

:::hint
```python
mc.fill(
    -12, 0, -16,
    -6, 3, -10,
    "deepslate_bricks",
    mode="hollow",
)
mc.fill(
    -9, 0, -10,
    -9, 1, -10, "iron_block",
)
mc.place(
    -9, 0, -13, "diamond_block",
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
    mc.message("Открыто!")
    mc.give("diamond")
    sound = "entity.player.levelup"
elif left_ok or right_ok:
    mc.message("Один ключ подходит")
else:
    mc.message("Закрыто")
mc.play_sound(-9, 0, -4, sound)
```
:::
