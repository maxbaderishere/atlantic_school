**Dados**

O carrinho começa em X = −2 e avança 3 em X duas vezes. No início e após cada movimento deixe `"iron_block"` em Y = 0, Z = −3.

**Resultado**

As marcas de ferro ficam em X = −2, 1 e 4.

:::hint
Atualize `x` antes de cada nova marca. O bloco colocado por `mc.place(x, 0, -3, ...)` fica na posição original.
:::

:::hint
```python
x = -2
mc.place(x, 0, -3, "iron_block")
x = x + 3
mc.place(x, 0, -3, "iron_block")
x = x + 3
mc.place(x, 0, -3, "iron_block")
```
:::
