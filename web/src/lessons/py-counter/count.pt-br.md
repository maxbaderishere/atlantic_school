**Dados** Preencha com `stone` uma fila em X de 0 a 9, Y = 0 e Z = −4. Troque a pedra por `gold_block` em X = 1, 4 e 7.

**Resultado** Leia as dez posições com `mc.get_block`. Envie ao chat uma mensagem com a quantidade de blocos de ouro. O resultado é 3.

:::hint
Some 1 se o nome do bloco for `gold_block`. Mostre a resposta depois do laço.
:::

:::hint
```python
mc.fill(
    0, 0, -4, 9, 0, -4, "stone"
)
for x in range(1, 8, 3):
    mc.place(x, 0, -4, "gold_block")

gold = 0
for x in range(10):
    block = mc.get_block(x, 0, -4)
    if block == "gold_block":
        gold += 1
mc.message(gold)
```
:::
