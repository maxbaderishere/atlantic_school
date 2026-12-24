Перехвачено сообщение: `FUHHSHU`. Сдвиг неизвестен, но их всего 25. Пусть Python попробует все!

Для каждого сдвига расшифруй слово (сдвигай **назад**) и напечатай в консоль. Известно, что слово начинается на `CRE`: такой вариант отправь в чат вместе со сдвигом.

:::hint
Нужен цикл в цикле: снаружи `shift` от 1 до 25, внутри буквы. Строчка `word = ""` стоит внутри внешнего цикла. Начало слова проверит `word.startswith("CRE")`.
:::

:::hint
```python
secret = "FUHHSHU"
for shift in range(1, 26):
    word = ""
    for letter in secret:
        n = ord(letter) - 65
        n = (n - shift) % 26
        word += chr(n + 65)
    print(shift, word)
    if word.startswith("CRE"):
        text = f"{shift}: {word}"
        mc.message(text)
```
:::
