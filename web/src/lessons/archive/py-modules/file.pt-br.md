Clique em “Novo arquivo” ao lado da aba `main.py` e dê o nome `builder.py`. Leve a função `lamp` para lá.

No `main.py`, importe o módulo e construa três lanternas: X = 0, 4 e 8.

:::hint
Se o Python mostrar `ModuleNotFoundError`, compare letra por letra o nome do arquivo e o nome depois de `import`.
:::

:::hint
```python
# builder.py
import atlantic_school as mc


def lamp(x):
    mc.place(x, 0, -4, "oak_log")
    mc.place(x, 1, -4, "glowstone")
```

```python
# main.py
import builder

for x in range(0, 9, 4):
    builder.lamp(x)
```
:::
