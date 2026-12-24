**Dados** O mapa do metrô é `"A-B--C-D"`. Cada símbolo ocupa uma posição em X a partir de 0, Y = 0 e Z = −12. `tile(ch)` devolve `iron_block` para um traço ou `gold_block` para uma estação marcada por letra.

**Resultado** A função `metro(line)` monta a linha e devolve o total de estações. O chat mostra `4` e os blocos de ouro ficam em X = 0, 2, 5 e 7.

:::hint
Guarde o resultado de `tile` e use o mesmo valor para construir e contar.
:::

:::hint
```python
def tile(ch):
    if ch == "-":
        return "iron_block"
    return "gold_block"


def metro(line):
    count = 0
    for x in range(len(line)):
        b = tile(line[x])
        mc.place(x, 0, -12, b)
        if b == "gold_block":
            count += 1
    return count


mc.message(metro("A-B--C-D"))
```
:::
