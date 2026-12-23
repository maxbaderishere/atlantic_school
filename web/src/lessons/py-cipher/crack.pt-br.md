Interceptamos uma mensagem: `FUHHSHU`. Não sabemos o deslocamento, mas só existem 25. O Python pode testar todos!

Para cada deslocamento, decifre a palavra (vá para **trás**) e mostre no console. Sabemos que ela começa com `CRE`: mande essa opção para o chat, com o deslocamento.

:::hint
É um laço dentro do outro: fora, `shift` de 1 a 25; dentro, as letras. A linha `word = ""` fica no laço de fora. O começo se testa com `word.startswith("CRE")`.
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
