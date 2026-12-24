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

O espaço também conta. O operador `in` procura caracteres consecutivos e diferencia maiúsculas e minúsculas. O sinal `+` junta strings.

```python
s = "Red Fox"
print(len(s), "Fox" in s)
```

Cada desafio é um programa independente. Você pode criar um arquivo para cada um e executar o arquivo aberto. Use `mc.message(...)` para responder no chat.
