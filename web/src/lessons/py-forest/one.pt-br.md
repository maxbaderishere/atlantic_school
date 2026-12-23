A função `tree(x, z)` já está pronta. Plante **uma** árvore em um lugar sorteado: X de −20 a 20, Z de −40 a −20.

Escreva o endereço no chat para não precisar procurar. Execute algumas vezes.

:::hint
Guarde os números sorteados nas variáveis `x` e `z`. Se você chamar `randint` de novo para a mensagem, sai outro número.
:::

:::hint
```python
import random


def tree(x, z):
    mc.fill(
        x - 1, 3, z - 1,
        x + 1, 5, z + 1,
        "moss_block",
    )
    mc.fill(
        x, 0, z,
        x, 3, z, "oak_log",
    )


x = random.randint(-20, 20)
z = random.randint(-40, -20)
tree(x, z)
mc.message(f"Árvore: {x}, {z}")
```
:::
