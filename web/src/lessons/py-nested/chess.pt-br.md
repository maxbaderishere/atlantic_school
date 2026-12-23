Aumente o piso para 8 × 8 (Z de −12 a −5) e pinte como um tabuleiro de xadrez: concreto branco e preto `"black_concrete"`.

Desenhe o canto do tabuleiro no papel e escreva `x + z` em cada casa. O que as casas brancas têm em comum?

:::hint
Em casas vizinhas, a soma `x + z` muda em 1: par, ímpar, par… O resto mostra se é par: `(x + z) % 2 == 0`.
:::

:::hint
```python
for x in range(8):
    for z in range(-12, -4):
        if (x + z) % 2 == 0:
            color = "white_concrete"
        else:
            color = "black_concrete"
        mc.place(x, -1, z, color)
```
:::
