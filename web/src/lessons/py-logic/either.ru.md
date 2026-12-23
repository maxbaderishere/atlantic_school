Пусть подходит и золото, и алмазный блок `"diamond_block"`. Уровень по-прежнему нужен.

Друг написал так, и ворота открываются **от любого блока**:

```python
good_key = (
    key == "gold_block"
    or "diamond_block"
)
```

Найди, что он забыл, и напиши правильно.

:::hint
Справа от `or` нет проверки, там просто текст. А непустой текст Python считает за «да». Допиши `key ==`.
:::

:::hint
```python
mc.fill(
    0, 0, -8,
    6, 3, -8, "stone_bricks",
)
mc.fill(
    3, 0, -8,
    3, 1, -8, "oak_planks",
)
level = mc.get_xp()
key = mc.get_block(3, 0, -4)
good_key = (
    key == "gold_block"
    or key == "diamond_block"
)
if level >= 5 and good_key:
    mc.fill(
        3, 0, -8,
        3, 1, -8, "air",
    )
    mc.message("Проходи!")
else:
    mc.message("Закрыто")
```
:::
