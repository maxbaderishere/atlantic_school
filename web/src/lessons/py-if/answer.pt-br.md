**Dados** Monte um muro de `stone_bricks` de (0, 0, −8) a (6, 3, −8) com porta de `oak_planks` de (3, 0, −8) a (3, 1, −8). Leia a chave em (3, 0, −4). Só `gold_block` abre a entrada trocando tábuas por `air`.

**Resultado** Uma única mensagem no chat por execução. Permita a passagem com ouro. Recuse outros blocos ou a posição vazia.

:::hint
O `if` leva dois comandos com o mesmo recuo. O `else` leva um.
:::

:::hint
```python
mc.fill(
    0, 0, -8,
    6, 3, -8, "stone_bricks",
)
mc.fill(
    3, 0, -8,
    3, 1, -8, "oak_planks",
)
key = mc.get_block(3, 0, -4)
if key == "gold_block":
    mc.fill(
        3, 0, -8,
        3, 1, -8, "air",
    )
    mc.message("GO")
else:
    mc.message("STOP")
```
:::
