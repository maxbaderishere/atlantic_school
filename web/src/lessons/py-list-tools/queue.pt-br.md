**Dados** Pedido `"stone glass bricks sand"`. A torre fica em X = 0 e Z = −8.

**Resultado** Separe o pedido, retire o primeiro bloco e empilhe a partir de Y = 0. Após cada bloco, envie ao chat o restante com um título. Serão quatro mensagens. Na última, só o título.

:::hint
`while blocks` repete enquanto houver itens. `pop(0)` encurta a lista. `mc.wait(1)` faz uma pausa de um segundo.
:::

:::hint
```python
order = "stone glass bricks sand"
blocks = order.split()
y = 0
while blocks:
    block = blocks.pop(0)
    mc.place(0, y, -8, block)
    y += 1
    rest = ", ".join(blocks)
    mc.message(f"Falta: {rest}")
    mc.wait(1)
```
:::
