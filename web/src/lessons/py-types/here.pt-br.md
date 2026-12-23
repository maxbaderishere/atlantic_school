O jogador não fica exatamente no meio do bloco, por isso as coordenadas têm ponto. O comando devolve cinco números de uma vez, e dá para separar todos em cinco variáveis:

```python
pos = mc.get_player_pos()
x, y, z, yaw, pitch = pos
```

Escreva no chat o seu X com uma casa depois do ponto: `round(x, 1)`. E coloque um bloco de ouro embaixo dos seus pés: `place` já escolhe o cubo inteiro.

:::hint
Os pés estão na altura `y`, então o bloco de baixo fica em `y - 1`. O número que sai do `round` também precisa de `str`.
:::

:::hint
```python
pos = mc.get_player_pos()
x, y, z, yaw, pitch = pos
near = round(x, 1)
mc.message("X = " + str(near))
mc.place(x, y - 1, z, "gold_block")
```
:::
