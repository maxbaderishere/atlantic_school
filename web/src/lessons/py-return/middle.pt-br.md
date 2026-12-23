Escreva a função `middle(a, b)`, que devolve o ponto no meio entre dois números.

Apague o programa antigo. Coloque duas pedras em X = 2 e X = 12, Z = −8, e ouro exatamente no centro. Teste com outros números.

:::hint
Some os números e divida por 2 sem quebrar. A soma vem primeiro, por isso os parênteses: `(a + b) // 2`.
:::

:::hint
```python
def middle(a, b):
    return (a + b) // 2


left = 2
right = 12
center = middle(left, right)
mc.place(left, 0, -8, "stone")
mc.place(right, 0, -8, "stone")
mc.place(
    center, 0, -8, "gold_block",
)
```
:::
