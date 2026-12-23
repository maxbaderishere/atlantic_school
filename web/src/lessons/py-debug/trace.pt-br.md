A estrada deve ter **dez** peças, X de 0 a 9, e lâmpadas em X = 0, 3, 6, 9. Um amigo escreveu assim:

```python
for x in range(1, 10):
    mc.place(x, -1, -4, "bricks")
    if x // 3 == 0:
        mc.place(
            x, 0, -4, "glowstone",
        )
```

O Python não vê erro, mas a estrada está errada. Limpe os blocos antigos e descubra as **duas** causas. Coloque `print(x, x // 3)` no laço e veja o que a condição está testando de verdade.

:::hint
`x // 3` diz quantas vezes o 3 cabe. Nós queremos “divide por 3 sem sobra”. Confira também em que número a estrada começa.
:::

:::hint
```python
for x in range(10):
    print(x, x % 3)
    mc.place(x, -1, -4, "bricks")
    if x % 3 == 0:
        mc.place(
            x, 0, -4, "glowstone",
        )
```
:::
