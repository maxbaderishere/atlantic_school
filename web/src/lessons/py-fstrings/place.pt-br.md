**Dados**

Chame `mc.get_player_pos()`. Os cinco números são X, Y, Z, rotação e inclinação.

**Resultado**

Uma mensagem com X e Z e uma casa decimal. Exemplo `X = 2.5, Z = -7.1`.

:::hint
O número dentro do texto fica `{x:.1f}`. Basta uma letra `f` antes das aspas para a frase toda.
:::

:::hint
```python
pos = mc.get_player_pos()
x, y, z, yaw, pitch = pos
place = f"X = {x:.1f}, Z = {z:.1f}"
mc.message(f"Estou aqui: {place}")
```
:::
