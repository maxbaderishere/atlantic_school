**Dados** A rua precisa de uma luminária. Escreva `lamp(x)`. Em Z = −21 coloque três blocos de `oak_fence` desde o chão com `glowstone` no topo. Separe a montagem do poste da colocação da luz.

**Resultado** Chame `lamp(6)`. Em X = 6, o poste ocupa Y de 0 a 2 e a luz fica em Y = 3.

:::hint
Faça `pole(x)` construir o suporte e devolver a altura livre para a luz.
:::

:::hint
```python
def pole(x):
    mc.fill(
        x, 0, -21, x, 2, -21,
        "oak_fence",
    )
    return 3


def lamp(x):
    y = pole(x)
    mc.place(x, y, -21, "glowstone")


lamp(6)
```
:::
