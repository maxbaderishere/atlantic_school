Guarde em `word` a palavra `"MINECRAFT"`. Faça uma fila de lã verde `"lime_wool"` com um bloco para cada letra. Z = −4.

Mande a primeira letra para o chat. Depois troque a palavra pelo seu nome: o tamanho mudou?

:::hint
Use o laço `for x in range(len(word))`. Não escreva o número: `len` conta para você.
:::

:::hint
```python
word = "MINECRAFT"
mc.message(word[0])
for x in range(len(word)):
    mc.place(x, 0, -4, "lime_wool")
```
:::
