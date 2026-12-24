**Dados**

`word = "Arara"`

**Resultado**

Se a palavra for igual nos dois sentidos ignorando maiúsculas, coloque `emerald_block` em (0, 0, −8). Caso contrário, coloque `red_wool`.

:::hint
Deixe todas as letras minúsculas: `word = word.lower()`. Depois compare `word` com `word[::-1]`.
:::

:::hint
```python
word = "Arara"
word = word.lower()
if word == word[::-1]:
    block = "emerald_block"
else:
    block = "red_wool"
mc.place(0, 0, -8, block)
```
:::
