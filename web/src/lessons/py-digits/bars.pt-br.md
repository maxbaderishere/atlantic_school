**Dados** Código `3095`. Cada algarismo dá a altura de uma barra de `lime_wool` a partir de Y = 0, em Z = −25. Os valores de X são 0, 1, 2 e 3.

**Resultado** Leia os algarismos com `while`. Faça barras de alturas 3, 0, 9 e 5 da esquerda para a direita. Deixe a posição do zero livre.

:::hint
Vá de X = 3 a X = 0. Mude de posição mesmo quando o algarismo for zero.
:::

:::hint
```python
n = 3095
x = 3
while n > 0:
    d = n % 10
    if d > 0:
        mc.fill(
            x, 0, -25,
            x, d - 1, -25,
            "lime_wool"
        )
    x -= 1
    n = n // 10
```
:::
