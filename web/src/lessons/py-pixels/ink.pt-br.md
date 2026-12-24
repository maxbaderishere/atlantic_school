**Dados** Carimbo `["#.#", "###", "#.#"]`. Cada símbolo `#` gasta uma gota.

**Resultado** Conte os símbolos `#` com dois laços. Envie ao chat o consumo em um número `7`.

:::hint
Percorra as linhas e em seguida os símbolos de cada linha.
:::

:::hint
```python
stamp = ["#.#", "###", "#.#"]
ink = 0
for line in stamp:
    for pixel in line:
        if pixel == "#":
            ink += 1
mc.message(ink)
```
:::
