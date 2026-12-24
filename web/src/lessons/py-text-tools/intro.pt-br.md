Dá para cortar um pedaço da string: uma **fatia**. Escrevemos o número do primeiro símbolo e o número **até** onde cortar:

```python
word = "red_wool"
print(word[0:3])
print(word[4:])
print(word[::-1])
print(word.upper())
print(word.replace("red", "blue"))
print(word.endswith("_wool"))
print(word.count("o"))
```

- `[4:]` vai do ?ndice 4 até o fim, e `[::-1]` fica de trás para a frente.
- `upper`, `replace` e `count` são **métodos**: comandos que a própria string sabe fazer. Eles vêm depois de um ponto.

A string original não muda: o método entrega uma nova. Quer guardar? Coloque em uma variável.

Combine métodos em sequência. `strip()` remove espaços das pontas e `lower()` converte para minúsculas. `find` dá o índice da primeira ocorrência ou −1. `isdigit()` verifica se a string tem dígitos e só dígitos.

```python
tag = "  HUB9  ".strip().lower()
print(tag.find("b"))
print(tag[-1].isdigit())
```

Cada desafio é um programa independente. Você pode criar um arquivo para cada um e executar o arquivo aberto. Use `mc.message(...)` para responder no chat.
