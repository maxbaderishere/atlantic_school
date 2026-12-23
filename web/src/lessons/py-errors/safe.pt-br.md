Escreva a função `safe_place(x, block)`. Ela tenta colocar o bloco e responde `True`; se não conseguir, `False`.

Faça em Z = −12 uma fila com esta lista, que tem um erro: `stone`, `diamond_blok`, `glass`, `bricks`. No fim, diga quantos blocos **deram certo**.

:::hint
`mc.errors.MinecraftError` captura qualquer erro do `mc`. Conte assim: `if safe_place(x, block): placed += 1`.
:::

:::hint
```python
def safe_place(x, block):
    try:
        mc.place(x, 0, -12, block)
        return True
    except mc.errors.MinecraftError:
        return False


blocks = [
    "stone",
    "diamond_blok",
    "glass",
    "bricks",
]
placed = 0
for x in range(len(blocks)):
    if safe_place(x, blocks[x]):
        placed += 1
mc.message(f"Prontos: {placed}")
```
:::
