**Dados**

A função `lamp` recebe X, a altura `height` do poste e o material da luz `light`. O poste de `"oak_log"` começa em Y = 0, Z = −4. Por padrão tem altura 3 e `"glowstone"` em cima.

**Resultado**

Em X = 0 uma lanterna padrão, em X = 4 uma de altura 6 e em X = 8 uma de altura padrão com `"sea_lantern"`. Passe só o que muda.

:::hint
Na chamada para X = 8 passe o terceiro argumento pelo nome `light`. Assim a altura padrão é mantida.
:::

:::hint
```python
def lamp(
    x, height=3, light="glowstone"
):
    mc.fill(
        x, 0, -4,
        x, height - 1, -4,
        "oak_log",
    )
    mc.place(x, height, -4, light)


lamp(0)
lamp(4, 6)
lamp(8, light="sea_lantern")
```
:::
