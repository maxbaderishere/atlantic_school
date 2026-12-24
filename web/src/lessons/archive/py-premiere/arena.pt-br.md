Construa o lugar do jogo. Deixe isso para uma só função, e faça cada execução começar com o cenário limpo.

No exemplo, é um campo 7 × 7 no chão: X e Z de 0 a 6. Explique as regras ao jogador em duas mensagens.

:::hint
O campo é um único `fill` em Y = −1. Ele também cobre as marcas do jogo anterior.
:::

:::hint
```python
SIZE = 7


def build_arena():
    last = SIZE - 1
    mc.fill(
        0, -1, 0,
        last, -1, last,
        "white_concrete",
    )
    mc.message("Há um tesouro!")
    mc.message("5 tentativas")


build_arena()
```
:::
