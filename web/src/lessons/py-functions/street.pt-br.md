**Dados**

`lamp(x)` coloca `"oak_log"` em (x, 0, −4) e `"glowstone"` acima. Passe X a partir de um laço.

**Resultado**

Quatro lanternas em X = 0, 3, 6 e 9.

:::hint
Os índices de `range(4)` começam em zero. Multiplique o índice pelo passo.
:::

:::hint
```python
def lamp(x):
    mc.place(x, 0, -4, "oak_log")
    mc.place(x, 1, -4, "glowstone")


for i in range(4):
    lamp(i * 3)
```
:::
