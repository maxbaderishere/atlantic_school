**Dados** Há 80 de combustível e são necessários 60. A escotilha está aberta (`closed = False`). Se houver combustível suficiente, verifique a escotilha.

**Resultado** Em (2, 0, −3) use `red_wool` se faltar combustível, `yellow_wool` se a escotilha estiver aberta e `lime_wool` se estiver tudo pronto. Espere amarelo.

:::hint
Escolha a cor dentro dos ramos e ponha o bloco depois das verificações.
:::

:::hint
```python
fuel = 80
closed = False
if fuel >= 60:
    if closed:
        lamp = "lime_wool"
    else:
        lamp = "yellow_wool"
else:
    lamp = "red_wool"
mc.place(2, 0, -3, lamp)
```
:::
