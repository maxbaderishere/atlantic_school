**Dados** A mina ocupa X de −3 a 3 e Z de −8 a −4, incluindo as bordas. Teste X = 3, Z = −8.

**Resultado** Na posição testada, em Y = 0, ponha `emerald_block` se estiver na mina ou `stone` se estiver fora. Espere esmeralda.

:::hint
Confira os dois limites de cada eixo.
:::

:::hint
```python
x = 3
z = -8
if -3 <= x <= 3 and -8 <= z <= -4:
    block = "emerald_block"
else:
    block = "stone"
mc.place(x, 0, z, block)
```
:::
