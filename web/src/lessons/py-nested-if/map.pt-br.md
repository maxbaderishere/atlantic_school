**Dados** No mapa, `x = -2` e `z = 6`. Com x < 0 fica a oeste (W), senão a leste (E). Com z < 0 fica ao norte (N), senão ao sul (S).

**Resultado** Envie ao chat o código `NW`, `NE`, `SW` ou `SE`. Espere `SW`. Teste a origem também.

:::hint
Divida o mapa em norte e sul. Depois divida cada metade em oeste e leste.
:::

:::hint
```python
x = -2
z = 6
if z < 0:
    if x < 0:
        mc.message("NW")
    else:
        mc.message("NE")
else:
    if x < 0:
        mc.message("SW")
    else:
        mc.message("SE")
```
:::
