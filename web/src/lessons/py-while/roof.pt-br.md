O programa constrói uma torre. Imagine que você não sabe a altura: um amigo pode mudar.

Comece com `y = 0` e suba enquanto o bloco no ponto (0, y, −4) não for ar. Coloque ouro onde parar. Mude a altura da torre e teste de novo.

:::hint
Leia o bloco na variável `block` antes do laço. Dentro dele, suba um passo e leia de novo; senão ela nunca muda.
:::

:::hint
```python
mc.fill(0, 0, -4, 0, 20, -4, "air")
mc.fill(
    0, 0, -4,
    0, 6, -4, "bricks",
)

y = 0
block = mc.get_block(0, y, -4)
while block != "air":
    y += 1
    block = mc.get_block(0, y, -4)
mc.place(0, y, -4, "gold_block")
```
:::
