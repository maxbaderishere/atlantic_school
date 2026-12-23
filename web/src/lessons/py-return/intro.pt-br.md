Alguns comandos **fazem** algo, como `place`. Outros **respondem**, como `get_block`: o resultado pode ir para uma variável. As suas funções também podem responder:

```python
def double(n):
    return n * 2


print(double(5))
print(double(5) + 1)
```

O `return` entrega o valor no lugar em que a função foi chamada e encerra a função na hora. As linhas depois dele não acontecem.

Não confunda com `print`: ele mostra o número a uma pessoa; `return` entrega o número ao programa.
