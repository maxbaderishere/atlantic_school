Alguém escreveu os comandos `place` e `message` antes de você. Para criar o seu, use a palavra `def`:

```python
def lamp(x):
    mc.place(x, 0, -4, "oak_log")
    mc.place(x, 1, -4, "glowstone")
```

Isso é uma **função**. `lamp` é o nome dela, e `x` é o que ela pergunta ao ser chamada. Sozinha, ela não constrói nada: é uma receita. Só começamos a cozinhar quando **chamamos** a função:

```python
lamp(0)
```
