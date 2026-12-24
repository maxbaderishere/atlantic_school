**Dados**

Coloque `red_wool` em (3, 0, −4). Leia o bloco com `mc.get_block`.

**Resultado**

Para lã, envie só a cor ao chat, aqui `red`. Caso contrário, avise que não é lã.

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
