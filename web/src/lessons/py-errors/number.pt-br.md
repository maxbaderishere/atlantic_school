O cliente mandou as alturas das torres em um texto: `"3 x 5"`. A segunda não é um número.

Corte o texto e construa torres de tijolo em X = 0, 1, 2, Z = −8. Onde não houver número, escreva “Pulando” e siga em frente. A terceira torre precisa aparecer!

:::hint
O `try` precisa ficar **dentro** do laço; senão, o primeiro erro acaba com tudo. No `except`, use `continue`.
:::

:::hint
```python
order = "3 x 5"
words = order.split()
for x in range(len(words)):
    try:
        height = int(words[x])
    except ValueError:
        mc.message("Pulando")
        continue
    mc.fill(
        x, 0, -8,
        x, height - 1, -8, "bricks",
    )
```
:::
