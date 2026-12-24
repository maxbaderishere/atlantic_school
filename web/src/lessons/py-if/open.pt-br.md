**Dados** Monte um muro de `stone_bricks` de (0, 0, −8) a (6, 3, −8) com porta de `oak_planks` de (3, 0, −8) a (3, 1, −8). Ponha `gold_block` à mão em (3, 0, −4) e leia esse bloco no mundo.

**Resultado** Só para ouro, substitua as duas tábuas por ar, `air`. Para concluir, abra a entrada. Teste a pedra também.

:::hint
Monte o portão fechado. Retire as tábuas dentro do `if`. Dá para dispensar o `else`.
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
```
:::
