Até agora o `range` começava em zero. Mas ele aceita até três números: **de onde**, **até onde** e **o passo**.

```python
print(list(range(5)))
print(list(range(2, 6)))
print(list(range(0, 10, 3)))
print(list(range(5, 0, -1)))
```

A função `list` só mostra todos os números de uma vez.

- O “até onde” **não entra** na contagem.
- Um passo negativo conta para trás.

O que `range(4, 20, 5)` mostra? Anote a resposta e confira.
