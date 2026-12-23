No Python, um texto se chama **string**. É uma fila de símbolos, e cada um tem um número. Como sempre, a contagem começa em zero:

```python
word = "CREEPER"
print(word[0])
print(word[-1])
print(len(word))
for letter in word:
    print(letter)
```

- `word[0]` é a primeira letra e `word[-1]`, a última.
- `len(word)` diz quantos símbolos existem.
- `for letter in word` pega as letras uma a uma, sem números.

O que acontece com `word[7]`? Pense antes: quantas letras há e qual é o número da última?
