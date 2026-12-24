**Дано**

`word = "MINECRAFT"`

**Результат**

В чат — первую букву. От (0, 0, −4) вдоль X положи по блоку `lime_wool` на букву.

:::hint
Нужен цикл `for x in range(len(word))`. Число писать не надо, его посчитает `len`.
:::

:::hint
```python
word = "MINECRAFT"
mc.message(word[0])
for x in range(len(word)):
    mc.place(x, 0, -4, "lime_wool")
```
:::
