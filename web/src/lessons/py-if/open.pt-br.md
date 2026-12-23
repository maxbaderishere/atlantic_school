Se a chave for um bloco de ouro `"gold_block"`, abra o portão: troque as tábuas por ar `"air"`.

Teste duas vezes: com ouro e com outro bloco qualquer.

:::hint
A passagem são as tábuas do segundo `fill`. Repita esse comando dentro do `if`, trocando o material.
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
