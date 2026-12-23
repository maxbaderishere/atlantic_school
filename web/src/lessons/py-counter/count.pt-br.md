O programa inicial faz uma fila de dez blocos, X de 0 a 9. Há ouro escondido entre as pedras.

Escreva um laço que percorre a fila, olha cada bloco e conta os de ouro. No fim, diga **uma única vez** quantos encontrou.

:::hint
Dentro do laço vai uma condição, e dentro dela, `gold += 1`. A mensagem fica sem recuo, depois do laço.
:::

:::hint
```python
mc.fill(0, 0, -4, 9, 1, -4, "air")
mc.fill(0, 0, -4, 9, 0, -4, "stone")
mc.place(2, 0, -4, "gold_block")
mc.place(3, 0, -4, "gold_block")
mc.place(6, 0, -4, "diamond_block")
mc.place(8, 0, -4, "gold_block")

gold = 0
for x in range(10):
    block = mc.get_block(x, 0, -4)
    if block == "gold_block":
        gold += 1
mc.message("Ouro: " + str(gold))
```
:::
