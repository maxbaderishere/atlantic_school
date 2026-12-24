**Dados**

O valor externo é `x = 8`. Dentro de `step(x)` aumente o parâmetro em um e mostre no chat. Passe o número original duas vezes e depois mostre o `x` externo.

**Resultado**

Três mensagens, `9`, `9`, `8`.

:::hint
Cada chamada recebe de novo o valor do argumento.
:::

:::hint
```python
x = 8


def step(x):
    x += 1
    mc.message(x)


step(x)
step(x)
mc.message(x)
```
:::
