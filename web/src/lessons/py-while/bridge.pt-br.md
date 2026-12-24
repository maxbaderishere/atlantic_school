**Dados** Duas equipes colocam `stone` a partir de X = 0 e X = 8 em direção ao centro, em Y = 0 e Z = −20.

**Resultado** Enquanto as pontas não se encontrarem, coloque duas pedras por passo. No encontro, ponha `emerald_block`. Serão oito pedras e uma esmeralda em X = 4.

:::hint
Um X aumenta e o outro diminui. Encerre o laço quando ficarem iguais.
:::

:::hint
```python
a = 0
b = 8
while a < b:
    mc.place(a, 0, -20, "stone")
    mc.place(b, 0, -20, "stone")
    a += 1
    b -= 1
gem = "emerald_block"
mc.place(a, 0, -20, gem)
```
:::
