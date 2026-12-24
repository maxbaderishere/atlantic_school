**Dados** Faça uma fila de `stone` em X de 0 a 9, Y = 0 e Z = −4. Ponha `gold_block` em X = 2, 3 e 8 e `diamond_block` em X = 6. Ouro vale 5, diamante 10 e pedra 0.

**Resultado** Leia as dez posições com `mc.get_block` e envie a soma dos pontos ao chat. O total esperado é 25.

:::hint
Crie ramos diferentes com `if` e `elif` para os dois blocos valiosos.
:::

:::hint
```python
mc.fill(0, 0, -4, 9, 1, -4, "air")
mc.fill(0, 0, -4, 9, 0, -4, "stone")
mc.place(2, 0, -4, "gold_block")
mc.place(3, 0, -4, "gold_block")
mc.place(6, 0, -4, "diamond_block")
mc.place(8, 0, -4, "gold_block")

score = 0
for x in range(10):
    block = mc.get_block(x, 0, -4)
    if block == "gold_block":
        score += 5
    elif block == "diamond_block":
        score += 10
mc.message("Pontos: " + str(score))
```
:::
