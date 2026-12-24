No exemplo inicial, três comandos colocam pedras em alturas diferentes. De quantas linhas você precisaria para fazer um arranha-céu?

Um **laço** repete comandos. Tente prever os números que vão aparecer no console.

```python
for i in range(3):
    print(i)
print("OK")
```

`range(3)` dá 0, 1 e 2. Antes de cada repetição, o `for` guarda o próximo número em `i`. Depois dos dois-pontos, use quatro espaços no início de cada linha que deve se repetir. Sem o recuo, o laço termina e `OK` aparece uma única vez.

Em `mc.place(x, y, z, block)`, você pode usar `i` em qualquer coordenada. Ao mudar X, você anda pela fila, com Y sobe e com Z atravessa a fila. Escolha uma tarefa e escreva um programa só para ela.
