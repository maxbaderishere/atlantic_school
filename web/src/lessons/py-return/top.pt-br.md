**Dados** Em Z = −4 construa três torres de `bricks` a partir de Y = 0. Em X = 0, 3 e 6 as alturas são 5, 8 e 3. Antes de construir, limpe as colunas com ar até Y = 20. `top(x)` lê os blocos com `mc.get_block` e devolve o Y da primeira posição vazia a partir do chão.

**Resultado** Ponha `red_wool` no topo encontrado de cada torre. As bandeiras ficarão em Y = 5, 8 e 3.

:::hint
Em `top` comece no zero e suba enquanto o bloco for diferente de `"air"`. Devolva a altura após o laço.
:::

:::hint
```python
def top(x):
    y = 0
    while mc.get_block(
        x, y, -4
    ) != "air":
        y += 1
    return y


heights = [5, 8, 3]
for i in range(len(heights)):
    x = i * 3
    h = heights[i]
    mc.fill(x, 0, -4, x, 20, -4,
            "air")
    mc.fill(x, 0, -4, x, h - 1, -4,
            "bricks")
    mc.place(x, top(x), -4,
             "red_wool")
```
:::
