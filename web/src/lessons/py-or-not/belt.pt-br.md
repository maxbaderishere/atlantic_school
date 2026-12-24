**Dados** Material `"stone"`. A esteira aceita tudo menos `"sand"` e `"gravel"`.

**Resultado** Em (1, 0, −6), use `lime_wool` para material aceito ou `red_wool` para recusado. Espere verde-limão.

:::hint
Junte as proibições com `or` entre parênteses e aplique `not` ao conjunto.
:::

:::hint
```python
b = "stone"
if not (b == "sand" or
        b == "gravel"):
    block = "lime_wool"
else:
    block = "red_wool"
mc.place(1, 0, -6, block)
```
:::
