**Dados**

`paint(x, color)` recebe um número e a palavra `"red"`, `"lime"` ou `"blue"`. Acrescente `"_wool"` à cor dentro da função.

**Resultado**

Em Y = 0 e Z = 7 há lã vermelha, verde e azul em X = 0, 1 e 2 respectivamente.

:::hint
Passe `color + "_wool"` diretamente a `mc.place`.
:::

:::hint
```python
def paint(x, color):
    block = color + "_wool"
    mc.place(x, 0, 7, block)


paint(0, "red")
paint(1, "lime")
paint(2, "blue")
```
:::
