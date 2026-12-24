**Dados**

Faça uma ponte de `length = 9` blocos de `"oak_planks"` desde (0, 0, −4) ao longo de X. Terminar em X = 9 daria dez tábuas. Calcule a ponta correta.

**Resultado**

O programa coloca nove tábuas e mostra o último X, `8`, no console.

:::hint
Começando do zero, o último X vale o comprimento menos um. Só conta a execução atual.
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
