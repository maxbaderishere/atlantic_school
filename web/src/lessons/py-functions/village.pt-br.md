**Dados**

`house(x, wall)` faz uma caixa oca de (x, 0, −12) a (x + 4, 3, −8) com o material `wall`. Entre os cantos em Z = −8 abra uma porta de dois blocos de altura com `"air"`.

**Resultado**

Duas casas com entradas. Uma de `"oak_planks"` em X = 0 e uma de `"bricks"` em X = 7.

:::hint
Passe o nome `wall` sem aspas a `mc.fill`. Use `mode="hollow"` para a caixa e então abra a porta.
:::

:::hint
```python
def house(x, wall):
    mc.fill(
        x, 0, -12,
        x + 4, 3, -8,
        wall, mode="hollow",
    )
    mc.fill(
        x + 2, 0, -8,
        x + 2, 1, -8,
        "air",
    )


house(0, "oak_planks")
house(7, "bricks")
```
:::
