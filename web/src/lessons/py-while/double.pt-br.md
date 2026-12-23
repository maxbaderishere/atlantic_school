Construa torres de cobre `"copper_block"`: a primeira tem altura 1 e cada nova tem **o dobro**. Pare quando a altura passar de 16. As torres ficam em X = 0, 2, 4…, Z = −8.

Quantas torres serão? Escreva as alturas em uma fila antes.

:::hint
O laço faz três coisas: constrói, dobra `height` e anda com `x`. Para dobrar: `height *= 2`.
:::

:::hint
```python
x = 0
height = 1
while height <= 16:
    mc.fill(
        x, 0, -8,
        x, height - 1, -8,
        "copper_block",
    )
    height *= 2
    x += 2
```
:::
