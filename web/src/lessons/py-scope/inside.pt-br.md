**Dados**

Dentro de `lamp(x)` defina `height = 3` e faça um poste de `"oak_log"` dessa altura em Z = −4 a partir do chão. Coloque `"glowstone"` no topo.

**Resultado**

Chame `lamp(0)` e envie ao chat a altura `3` fora da função.

:::hint
Termine a função com `return height`. Guarde o resultado da chamada com um novo nome.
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
