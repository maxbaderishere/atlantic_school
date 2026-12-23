Percorra a palavra `"MINECRAFT"` letra por letra. Vogal vira bloco de ouro; consoante, pedra.

Para saber se a letra é uma vogal, use a palavra `in`: `letter in "AEIOU"`.

:::hint
O laço `for letter in word` não traz o número, então conte o `x` você mesmo: crie antes do laço e some 1 no fim de cada repetição.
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
