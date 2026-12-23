Faça uma máquina: ela vê a lã e coloca no ponto (5, 0, −4) um **concreto da mesma cor**. O nome do concreto é igual, mas termina com `_concrete`.

Não precisa testar as 16 cores com `if`. Teste com três cores e com pedra.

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
