**Dados** Leia `mc.get_block(4, 0, -7)`. Para a verificação, deixe o espaço vazio. Se estiver ocupado, veja se há `diamond_block`.

**Resultado** No chat, `AIR` se vazio, `WIN` para bloco de diamante e `MISS` para qualquer outro bloco. Espere `AIR`.

:::hint
Você também pode colocar um `if` dentro de um `else`.
:::

:::hint
```python
b = mc.get_block(4, 0, -7)
if b == "air":
    mc.message("AIR")
else:
    if b == "diamond_block":
        mc.message("WIN")
    else:
        mc.message("MISS")
```
:::
