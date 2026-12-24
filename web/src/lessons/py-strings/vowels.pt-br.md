**Dados**

`MINECRAFT` · `AEIOU`

**Resultado**

Monte uma fila por letra. Use `gold_block` para as vogais de AEIOU e `stone` para as demais.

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
