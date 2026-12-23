Coloque uma pedra luminosa em cima do ouro **mais distante**. Só pode haver uma.

Comece com `last = -1`, que significa “ainda não achei nada”. Toda vez que encontrar ouro, guarde o X. Se depois do laço ainda for −1, escreva “Não há ouro”.

:::hint
Dentro do laço: `last = x`. O lugar novo substitui o antigo e, no fim, sobra o último. Coloque a luz só depois do laço.
:::

:::hint
```python
mc.fill(0, 0, -4, 9, 1, -4, "air")
mc.fill(0, 0, -4, 9, 0, -4, "stone")
mc.place(2, 0, -4, "gold_block")
mc.place(3, 0, -4, "gold_block")
mc.place(6, 0, -4, "diamond_block")
mc.place(8, 0, -4, "gold_block")

last = -1
for x in range(10):
    block = mc.get_block(x, 0, -4)
    if block == "gold_block":
        last = x
if last == -1:
    mc.message("Não há ouro")
else:
    mc.place(
        last, 1, -4, "glowstone",
    )
```
:::
