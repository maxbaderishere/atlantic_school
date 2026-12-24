**Dados**

A função `bar(x, n)` constrói uma barra vertical de `"blue_wool"` de altura `n` a partir do chão em Z = 4.

**Resultado**

Em X = 1 a altura é 2, em X = 3 é 5 e em X = 5 é 3.

:::hint
Para o segundo canto de `mc.fill`, use Y = `n - 1`.
:::

:::hint
```python
def bar(x, n):
    mc.fill(
        x, 0, 4, x, n - 1, 4,
        "blue_wool"
    )


bar(1, 2)
bar(3, 5)
bar(5, 3)
```
:::
