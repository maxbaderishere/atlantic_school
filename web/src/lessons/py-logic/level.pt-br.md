O programa já lê o seu nível. Abra a passagem se o nível for 5 ou mais. Se não, avise que falta nível.

Para testar, mude o nível: `mc.add_xp(5)` soma cinco e `mc.add_xp(-5)` tira. Teste exatamente com 5: abriu?

:::hint
“Cinco ou mais” é `level >= 5`. Com o sinal `>`, quem tem nível 5 não passa.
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
if level >= 5:
    mc.fill(
        3, 0, -8,
        3, 1, -8, "air",
    )
    mc.message("Pode passar!")
else:
    mc.message("Precisa do nível 5")
```
:::
