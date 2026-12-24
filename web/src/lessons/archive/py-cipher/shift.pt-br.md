Cifre a palavra `"HELLO"` com deslocamento 3 e mande para o chat. O resultado é `KHOOR`.

A string nova cresce letra por letra: começa vazia, `secret = ""`, e depois `secret += letra`. É o cofrinho de antes, agora com texto.

:::hint
Para uma letra: o número é `n = ord(letter) + shift`, e depois vem `chr(n)`. Mande a mensagem depois do laço.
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
