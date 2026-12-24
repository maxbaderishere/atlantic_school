**Dados** Sete blocos de `bricks` na fila de (0, 0, −10) até (6, 0, −10).

**Resultado** Crie a fila e leia da esquerda para a direita. Ao achar `air`, envie X ao chat e pare. Sem passagem, use `else` para enviar uma mensagem `WALL`. Aqui sai `WALL`.

:::hint
Alinhe `else` com `for`. Depois teste trocar um tijolo por ar.
:::

:::hint
```python
mc.fill(
    0, 0, -10, 6, 0, -10, "bricks"
)
for x in range(7):
    block = mc.get_block(x, 0, -10)
    if block == "air":
        mc.message(x)
        break
else:
    mc.message("WALL")
```
:::
