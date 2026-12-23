Mande uma única mensagem: “Estou aqui: X = 2.5, Z = -7.1”. Os números têm uma casa depois do ponto.

Pegue as coordenadas de `mc.get_player_pos()`: são cinco números.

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
