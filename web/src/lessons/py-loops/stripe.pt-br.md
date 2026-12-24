**Dados** Sete posições em X de 0 a 6, Y = 0 e Z = −21. Use `red_wool` nos valores pares de X e `white_wool` nos demais.

**Resultado** Faça uma faixa vermelha e branca com um laço. As duas pontas devem ser vermelhas.

:::hint
Use `if x % 2 == 0` para escolher a cor dentro do laço. Depois da escolha, coloque um bloco.
:::

:::hint
```python
for x in range(7):
    if x % 2 == 0:
        color = "red_wool"
    else:
        color = "white_wool"
    mc.place(x, 0, -21, color)
```
:::
