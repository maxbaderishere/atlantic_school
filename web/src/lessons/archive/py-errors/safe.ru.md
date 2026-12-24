Напиши функцию `safe_place(x, block)`. Она пробует поставить блок и отвечает `True`, а если не вышло — `False`.

Поставь на Z = −12 ряд из списка, где есть опечатка: `stone`, `diamond_blok`, `glass`, `bricks`. В конце напиши, сколько блоков **получилось**.

:::hint
`mc.errors.MinecraftError` ловит любую ошибку `mc`. Считай так: `if safe_place(x, block): placed += 1`.
:::

:::hint
```python
def safe_place(x, block):
    try:
        mc.place(x, 0, -12, block)
        return True
    except mc.errors.MinecraftError:
        return False


blocks = [
    "stone",
    "diamond_blok",
    "glass",
    "bricks",
]
placed = 0
for x in range(len(blocks)):
    if safe_place(x, blocks[x]):
        placed += 1
mc.message(f"Готово: {placed}")
```
:::
