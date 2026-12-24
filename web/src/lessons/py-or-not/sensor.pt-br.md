**Dados** Use `mc.get_block` para verificar (−2, 0, −4) e (2, 0, −4). Para concluir, deixe as duas posições vazias.

**Resultado** Se alguma estiver ocupada, ponha `red_wool` em (0, 0, −4), senão `glass`. Espere vidro.

:::hint
Uma posição ocupada é diferente de `"air"`.
:::

:::hint
```python
a = mc.get_block(-2, 0, -4)
b = mc.get_block(2, 0, -4)
if a != "air" or b != "air":
    block = "red_wool"
else:
    block = "glass"
mc.place(0, 0, -4, block)
```
:::
