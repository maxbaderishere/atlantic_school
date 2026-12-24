**Dados** Alturas `[5, 2, 7, 1, 4]`. Comece em (0, 0, −8) e avance em X.

**Resultado** Use `sorted` e construa torres em ordem crescente 1, 2, 4, 5 e 7. Mostre o máximo `7` no chat. Escolha o material.

:::hint
A altura do último bloco é uma unidade menor que a quantidade de blocos.
:::

:::hint
```python
heights = [5, 2, 7, 1, 4]
ordered = sorted(heights)
for x in range(len(ordered)):
    top = ordered[x] - 1
    mc.fill(
        x, 0, -8,
        x, top, -8, "bricks"
    )
mc.message(max(heights))
```
:::
