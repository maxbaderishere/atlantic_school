Agora vamos fazer uma torre com a fila. Tire um bloco do começo da lista, coloque no topo e escreva no chat o que ainda falta. Pausa de um segundo. A torre fica em X = 0, Z = −8.

O laço continua até a lista ficar vazia. Para o Python, lista vazia quer dizer “não”, então basta `while blocks:`.

:::hint
`block = blocks.pop(0)` retira e entrega ao mesmo tempo. O que falta aparece com `", ".join(blocks)`. Escreva uma palavra antes, para a mensagem não ficar vazia.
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
