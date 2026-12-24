**Dados**

Fora da função vale `color = "blue_wool"`. Dentro de `paint()` defina `color = "red_wool"` e coloque um bloco em (2, 0, 4). Após a chamada use a variável externa em (3, 0, 4).

**Resultado**

Lã vermelha à esquerda e azul à direita.

:::hint
O segundo `mc.place` fica fora da função.
:::

:::hint
```python
color = "blue_wool"


def paint():
    color = "red_wool"
    mc.place(2, 0, 4, color)


paint()
mc.place(3, 0, 4, color)
```
:::
