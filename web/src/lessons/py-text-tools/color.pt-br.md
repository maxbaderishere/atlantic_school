Coloque com a mão uma lã de qualquer cor no ponto (3, 0, −4). O nome dela termina com `_wool`: `red_wool`, `light_blue_wool`.

Se for lã, escreva no chat **só a cor**. Se não for, “Isso não é lã”.

:::hint
`"_wool"` tem cinco símbolos. Tudo menos os cinco últimos é `name[:-5]`.
:::

:::hint
```python
name = mc.get_block(3, 0, -4)
if name.endswith("_wool"):
    mc.message(name[:-5])
else:
    mc.message("Isso não é lã")
```
:::
