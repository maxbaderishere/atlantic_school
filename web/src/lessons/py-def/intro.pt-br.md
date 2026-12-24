Dê um só nome a várias ações. Quantas mensagens vão aparecer no chat?

```python
def ready():
    mc.message("A")
    mc.message("B")


mc.message("0")
ready()
```

`def` cria uma **função**. Depois do nome vêm os parênteses vazios e os dois pontos. As linhas com recuo de quatro espaços formam o corpo da função. Ele roda inteiro a cada chamada de `ready()`.

Primeiro aparece 0, depois A e B. Apague a chamada e confira sua previsão. A definição sozinha não envia mensagens.
