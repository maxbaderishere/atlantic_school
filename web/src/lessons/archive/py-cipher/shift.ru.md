Зашифруй слово `"HELLO"` со сдвигом 3 и отправь в чат. Должно выйти `KHOOR`.

Новую строку собираем по букве: сначала она пустая, `secret = ""`, потом `secret += буква`. Это знакомая «копилка», только для текста.

:::hint
Для одной буквы: номер `n = ord(letter) + shift`, потом `chr(n)`. Сообщение отправляй после цикла.
:::

:::hint
```python
word = "HELLO"
shift = 3
secret = ""
for letter in word:
    n = ord(letter) + shift
    secret += chr(n)
mc.message(secret)
```
:::
