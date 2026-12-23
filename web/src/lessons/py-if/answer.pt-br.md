O guardião não pode ficar calado. Quando o portão abre, ele escreve “Pode passar!”. Se a chave for outra: “Pare! Não é essa chave”.

Cada execução deve mandar exatamente uma mensagem.

:::hint
A primeira mensagem fica no `if`, a segunda no `else`. Sem o recuo, a mensagem chegaria sempre.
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
    mc.message("Pode passar!")
else:
    mc.message("Pare! Chave errada")
```
:::
