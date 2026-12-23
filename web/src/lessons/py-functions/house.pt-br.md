O comando `fill` enche uma caixa de um canto ao outro. O modo `mode="hollow"` deixa a caixa vazia por dentro:

```python
mc.fill(
    x, 0, -12,
    x + 4, 3, -8,
    "oak_planks", mode="hollow",
)
```

Dentro dos parênteses, um comando longo pode ocupar várias linhas. Aqui temos o primeiro canto, o segundo canto e o material.

Escreva a função `house(x)`: primeiro a caixa da casa, depois a entrada. A entrada é ar, `"air"`, em dois cubos da parede mais próxima das lanternas. Chame `house(0)`.

:::hint
A parede mais próxima fica em Z = −8, e o meio da casa, em X = `x + 2`. A porta ocupa as alturas 0 e 1.
:::

:::hint
```python
def house(x):
    mc.fill(
        x, 0, -12,
        x + 4, 3, -8,
        "oak_planks", mode="hollow",
    )
    mc.fill(
        x + 2, 0, -8,
        x + 2, 1, -8,
        "air",
    )


house(0)
```
:::
