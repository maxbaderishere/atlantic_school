**Dados**

Fique sobre a grama. Use `pos = mc.get_player_pos()` e `x, y, z, yaw, pitch = pos`. Os dois últimos números indicam a direção do olhar.

**Resultado**

Envie X ao chat com uma casa decimal. Coloque `"gold_block"` sob os pés. Para X = −2.53, o chat mostra −2.5 e o bloco fica em X = −3.

:::hint
`round(x, 1)` arredonda para a mensagem. Para o bloco, use X e Z originais e subtraia 1 de Y.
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
