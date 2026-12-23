Пройди слово `"MINECRAFT"` по буквам. Гласная — золотой блок, согласная — камень.

Проверка «буква есть среди гласных» пишется словом `in`: `letter in "AEIOU"`.

:::hint
Цикл `for letter in word` не даёт номера, поэтому место `x` считай сам: заведи до цикла и прибавляй 1 в конце каждого повтора.
:::

:::hint
```python
word = "MINECRAFT"
x = 0
for letter in word:
    if letter in "AEIOU":
        block = "gold_block"
    else:
        block = "stone"
    mc.place(x, 0, -4, block)
    x += 1
```
:::
