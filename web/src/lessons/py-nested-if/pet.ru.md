**Дано** Волк рядом (`near = True`), костей нет (`bones = 0`). Если волка нет, ищи его. Если есть, проверь запас костей.

**Результат** В чат `FIND` при поиске, `FEED` при кормлении или `BONE?` при нехватке. Жди `BONE?`.

:::hint
Ноль костей важен только рядом с волком.
:::

:::hint
```python
near = True
bones = 0
if near:
    if bones > 0:
        mc.message("FEED")
    else:
        mc.message("BONE?")
else:
    mc.message("FIND")
```
:::
