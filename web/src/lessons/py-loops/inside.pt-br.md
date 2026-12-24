**Dados** Seis blocos de `bricks` para um cais. A fila começa em (0, 0, −9) e avança em X.

**Resultado** Coloque os tijolos com um laço. Quando a fila estiver pronta, envie uma única mensagem de entrega ao chat.

:::hint
Se `mc.message` tiver o mesmo recuo que `mc.place`, você verá seis mensagens.
:::

:::hint
```python
for i in range(6):
    mc.place(i, 0, -9, "bricks")
mc.message("OK")
```
:::
