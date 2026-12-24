**Dados** Faça uma fila de `stone` em X de 0 a 9, Y = 0 e Z = −4. Troque a pedra por `gold_block` em X = 0, 5 e 8.

**Resultado** Leia dez posições com `mc.get_block`. Coloque um único `glowstone` sobre o ouro de maior X, em (8, 1, −4). Para experimentar, tire todo o ouro do programa. Nesse caso, avise no chat que não há ouro.

:::hint
Comece com `last = -1` e atualize `last` a cada descoberta. Decida o que fazer depois do laço.
:::

:::hint
```python
mc.fill(0, 0, -4, 9, 1, -4, "air")
mc.fill(0, 0, -4, 9, 0, -4, "stone")
gold = "gold_block"
mc.place(0, 0, -4, gold)
mc.place(5, 0, -4, gold)
mc.place(8, 0, -4, gold)

last = -1
for x in range(10):
    block = mc.get_block(x, 0, -4)
    if block == gold:
        last = x
if last == -1:
    mc.message("gold_block = 0")
else:
    mc.place(
        last, 1, -4, "glowstone"
    )
```
:::
