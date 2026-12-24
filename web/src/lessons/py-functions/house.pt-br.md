**Dados**

`house(x)` constrói uma casa oca de `"oak_planks"` de (x, 0, −12) a (x + 4, 3, −8). Abra uma entrada de um bloco de largura e dois de altura na parede Z = −8 entre os cantos.

**Resultado**

A chamada `house(0)` cria uma casa com entrada a partir do chão ou do piso da casa.

:::hint
Chame `mc.fill` duas vezes. Primeiro com `mode="hollow"`, depois com `"air"`. Pode usar X = `x + 2`.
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
