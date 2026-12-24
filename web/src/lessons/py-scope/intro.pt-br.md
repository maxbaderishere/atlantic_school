Qual número vai aparecer primeiro no chat? Tente adivinhar e execute.

```python
size = 10


def check():
    size = 3
    mc.message(size)


check()
mc.message(size)
```

Dentro de `check` a atribuição cria uma variável **local** chamada `size`. Ela só está disponível nessa chamada. Fora da função a variável original continua valendo 10. A saída será 3 e depois 10.

O conjunto de lugares em que um nome está disponível é seu **escopo**. Parâmetros também são locais. Se uma função apenas lê um nome que não foi definido nela, o Python procura fora.
