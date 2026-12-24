**Dados** Cada um dos três baús tem um cadeado. O primeiro tem 2 posições, o segundo tem 3 e o terceiro tem 4.

**Resultado** Multiplique as quantidades de posições em um laço e envie uma mensagem ao chat. O resultado é `24` combinações.

:::hint
Se começar em zero, o produto vai continuar zero. Comece em 1. `ways *= n` equivale a `ways = ways * n`.
:::

:::hint
```python
ways = 1
for n in range(2, 5):
    ways *= n
mc.message(ways)
```
:::
