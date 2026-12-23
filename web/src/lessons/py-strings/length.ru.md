Положи в `word` слово `"MINECRAFT"`. Построй ряд из зелёной шерсти `"lime_wool"`: сколько букв, столько блоков. Z = −4.

В чат напиши первую букву. Потом поменяй слово на своё имя: длина ряда изменилась?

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
