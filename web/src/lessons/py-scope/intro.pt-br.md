O que o programa mostra? Pense antes de executar.

```python
height = 10


def lamp():
    height = 3
    print(height)


lamp()
print(height)
```

Uma variável criada **dentro** da função é **local**. Ela nasce na chamada e desaparece no fim. De fora não dá para ver, mesmo com nome igual.

As variáveis criadas fora são **globais**. A função pode ler, mas não pode mudar assim, sem mais nem menos.

Isso ajuda: você pode usar `x` e `y` em todas as funções sem medo de confusão.
