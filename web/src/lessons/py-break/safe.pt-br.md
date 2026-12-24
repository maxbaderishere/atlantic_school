**Dados** Estrada de `stone` em X de 0 a 14, Y = −1 e Z = −4. Troque a pedra por `glass` em X = 3 e 6 e por `magma_block` em X = 9.

**Resultado** Crie a estrada e avance desde X = 0. Ponha `torch` sobre pedra em Y = 0 e pule o vidro. Ao achar magma, avise no chat e pare. Se chegar ao fim, avise em `else` que é seguro. Aqui haverá sete tochas e um aviso.

:::hint
Avise do perigo antes do `break`. Para testar o outro caso, experimente tirar o magma do programa.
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
