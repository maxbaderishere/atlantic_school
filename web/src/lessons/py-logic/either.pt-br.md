Agora servem tanto o ouro quanto o bloco de diamante `"diamond_block"`. O nível continua sendo necessário.

Um amigo escreveu assim, e o portão abre com **qualquer bloco**:

```python
good_key = (
    key == "gold_block"
    or "diamond_block"
)
```

Descubra o que faltou e escreva do jeito certo.

:::hint
À direita do `or` não há condição, só um texto. E o Python trata um texto não vazio como “sim”. Acrescente `key ==`.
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
level = mc.get_xp()
key = mc.get_block(3, 0, -4)
good_key = (
    key == "gold_block"
    or key == "diamond_block"
)
if level >= 5 and good_key:
    mc.fill(
        3, 0, -8,
        3, 1, -8, "air",
    )
    mc.message("Pode passar!")
else:
    mc.message("Fechado")
```
:::
