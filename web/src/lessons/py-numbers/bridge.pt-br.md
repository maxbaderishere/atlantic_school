A ponte deve ter exatamente 9 tábuas. Execute e conte. De onde veio a décima?

A contagem começa em X = 0. Crie a variável `last`, o lugar da última tábua, e calcule esse valor a partir de `length`. Mostre `last` no console.

:::hint
As tábuas ficam em X = 0, 1, 2… Com duas tábuas, a última está em X = 1. E com nove?
:::

:::hint
```python
length = 9
last = length - 1
mc.fill(
    0, 0, -4,
    last, 0, -4,
    "oak_planks",
)
print(last)
```
:::
