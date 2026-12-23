Um palíndromo é igual nos dois sentidos. Teste `word = "Arara"`: se for palíndromo, coloque um bloco de esmeralda no ponto (0, 0, −8); se não, lã vermelha.

Por que no começo a resposta é “não”? Repare na letra maiúscula.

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
