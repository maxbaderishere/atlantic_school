**Dados** Desenhe uma faixa de pedestres em Y = −1. `stripe(x, color)` faz uma tira de Z = −6 até −3. `crossing(n)` alterna `white_concrete` e `black_concrete`.

**Resultado** A chamada `crossing(5)` desenha 5 tiras de X = 0 a 4. Brancas em 0, 2 e 4 e pretas em 1 e 3.

:::hint
Guarde as duas cores em uma lista. O resto da divisão de X por 2 dá o índice da cor.
:::

:::hint
```python
def stripe(x, color):
    mc.fill(
        x, -1, -6, x, -1, -3, color
    )


def crossing(n):
    colors = [
        "white_concrete",
        "black_concrete",
    ]
    for x in range(n):
        stripe(x, colors[x % 2])


crossing(5)
```
:::
