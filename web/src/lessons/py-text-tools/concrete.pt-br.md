**Dados**

Coloque `red_wool` em (3, 0, −4). Leia o material do mundo.

**Resultado**

Em (5, 0, −4), coloque concreto da mesma cor, aqui `red_concrete`. Para um bloco sem o final `_wool`, deixe ar.

:::hint
`name.replace("_wool", "_concrete")` entrega o nome novo. Faça isso só dentro da condição da lã.
:::

:::hint
```python
name = mc.get_block(3, 0, -4)
mc.place(5, 0, -4, "air")
if name.endswith("_wool"):
    new = name.replace(
        "_wool", "_concrete",
    )
    mc.place(5, 0, -4, new)
    mc.message(new)
else:
    mc.message("Isso não é lã")
```
:::
