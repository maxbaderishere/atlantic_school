Uma floresta de verdade não cresce em filas. Precisamos do **acaso**. O módulo `random` cuida disso:

```python
import random

print(random.randint(1, 6))
print(random.choice(["sim", "não"]))
print(random.random())
```

- `randint(1, 6)` dá um inteiro de 1 a 6, **com as duas pontas**. No `range` não era assim!
- `choice(lista)` dá um valor sorteado da lista.
- `random()` dá um número com ponto entre 0 e 1.

Execute três vezes. A linha do `import` fica bem no começo do programa.
