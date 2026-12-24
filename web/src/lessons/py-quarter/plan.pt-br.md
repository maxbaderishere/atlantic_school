A cidade precisa de cercas de vários comprimentos. Imagine que você já sabe colocar um poste. Que outro comando poderia montar uma cerca com quatro postes?

```python
def post(x):
    mc.place(x, 0, -3, "oak_log")


def line(n):
    for i in range(n):
        post(2 * i)


line(4)
```

`post` cuida de um poste e `line` escolhe as posições. Com `line(4)`, os postes ficarão em X = 0, 2, 4 e 6. Para mudar o espaçamento, basta ajustar `line`.

Dividir um problema em partes se chama **decomposição**. Aqui há oito encomendas independentes. Você pode começar cada uma com um arquivo vazio. Primeiro escolha os nomes e parâmetros das funções.
