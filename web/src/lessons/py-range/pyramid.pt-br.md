Construa uma pirâmide de arenito `"sandstone"` com cinco camadas. A de baixo é um quadrado de (0, 0, −20) até (8, 0, −12). Cada camada seguinte perde um bloco **de cada lado**.

Faça uma tabela para as camadas y = 0, 1, 2: qual é o X da esquerda? E o da direita?

:::hint
A borda esquerda anda para a direita: `y`. A direita anda para a esquerda: `8 - y`. Com Z é igual: `-20 + y` e `-12 - y`.
:::

:::hint
```python
for y in range(5):
    mc.fill(
        y, y, -20 + y,
        8 - y, y, -12 - y,
        "sandstone",
    )
```
:::
