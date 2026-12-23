No programa da lição, `height` mora dentro de `lamp`. Escreva `mc.message(height)` no fim e execute. Leia o erro.

Conserte fazendo a função **contar** a altura: ela devolve `height`, e você guarda a resposta em uma variável e manda para o chat.

:::hint
A última linha da função é `return height`. Na chamada: `size = lamp(0)`.
:::

:::hint
```python
def lamp(x):
    height = 3
    mc.fill(
        x, 0, -4,
        x, height - 1, -4,
        "oak_log",
    )
    mc.place(
        x, height, -4, "glowstone",
    )
    return height


size = lamp(0)
mc.message(size)
```
:::
