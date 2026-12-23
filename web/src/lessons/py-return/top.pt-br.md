Volte ao programa inicial, com as três torres. Escreva a função `top(x)`: ela sobe a partir do chão e devolve a altura do **primeiro lugar vazio** em Z = −4.

Use `top` para colocar uma lã vermelha em cima de cada torre.

:::hint
Você já escreveu esse `while` na lição “Até chegar lá”. Agora ele mora dentro da função e termina com `return y`.
:::

:::hint
```python
def tower(x, height):
    mc.fill(
        x, 0, -4,
        x, 20, -4, "air",
    )
    mc.fill(
        x, 0, -4,
        x, height - 1, -4, "bricks",
    )


def top(x):
    y = 0
    block = mc.get_block(x, y, -4)
    while block != "air":
        y += 1
        block = mc.get_block(
            x, y, -4,
        )
    return y


tower(0, 5)
tower(3, 8)
tower(6, 3)

for x in range(0, 7, 3):
    y = top(x)
    mc.place(x, y, -4, "red_wool")
```
:::
