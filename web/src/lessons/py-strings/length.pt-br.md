**Dados**

`word = "MINECRAFT"`

**Resultado**

Envie a inicial ao chat. A partir de (0, 0, −4), siga no eixo X colocando um bloco de `lime_wool` por letra.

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
