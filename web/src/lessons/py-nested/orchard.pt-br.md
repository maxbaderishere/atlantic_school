**Dados** Três linhas em X = 0, 3 e 6 e quatro em Z = −20, −18, −16 e −14.

**Resultado** Ponha `melon` em cada cruzamento em Y = 0. Serão 12 melancias.

:::hint
Use um passo diferente em cada `range`.
:::

:::hint
```python
for x in range(0, 7, 3):
    for z in range(-20, -13, 2):
        mc.place(x, 0, z, "melon")
```
:::
