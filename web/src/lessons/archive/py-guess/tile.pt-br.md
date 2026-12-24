O programa inicial monta as peças: X de 1 a 9, Z = 6. Escreva a função `read_tile()`, que devolve o número da peça embaixo do jogador.

Dê três segundos para o jogador se posicionar e mande o número para o chat. Teste a primeira e a última peça.

:::hint
O comando devolve cinco números, mas só o primeiro interessa: `pos[0]`. Lemos uma tupla pelo número, como uma lista.
:::

:::hint
```python
def read_tile():
    pos = mc.get_player_pos()
    return int(pos[0])


for x in range(1, 10):
    if x % 2 == 0:
        color = "white_concrete"
    else:
        color = "blue_concrete"
    mc.place(x, -1, 6, color)

mc.message("Escolha a peça")
mc.wait(3)
mc.message(read_tile())
```
:::
