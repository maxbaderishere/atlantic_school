O cliente mandou um texto só. O método `split` corta nos espaços e entrega uma lista. O método `join` faz o contrário: cola a lista em um texto.

```python
line = "stone glass bricks"
blocks = line.split()
print(blocks)
print(", ".join(blocks))
```

A lista também sabe:

- `insert(0, x)`: colocar no lugar de número 0;
- `remove(x)`: tirar o primeiro valor igual;
- `pop(0)`: retirar o valor de número 0 e **entregar** para você.
