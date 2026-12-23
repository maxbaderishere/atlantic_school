O laço também pode ter um `else`. Ele acontece quando o laço chega ao fim **sem** `break`.

O programa deve escrever “Há magma!” se precisou parar e “Caminho seguro” se chegou ao fim. Teste os dois casos: apague a linha do magma e execute de novo.

:::hint
O `else` fica alinhado com o `for`, e não com o `if`. A primeira mensagem vem logo antes do `break`.
:::

:::hint
```python
mc.fill(0, 0, -4, 14, 0, -4, "air")
mc.fill(
    0, -1, -4,
    14, -1, -4, "stone",
)
mc.place(3, -1, -4, "glass")
mc.place(6, -1, -4, "glass")
mc.place(9, -1, -4, "magma_block")

for x in range(15):
    road = mc.get_block(x, -1, -4)
    if road == "magma_block":
        mc.message("Há magma!")
        break
    if road == "glass":
        continue
    mc.place(x, 0, -4, "torch")
else:
    mc.message("Caminho seguro")
```
:::
