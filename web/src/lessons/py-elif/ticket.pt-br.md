**Dados** Menores de 6 anos entram de graça. Dos 6 aos 12 anos o ingresso custa 4 moedas. Acima de 12, custa 9. O visitante tem 12 anos.

**Resultado** Envie o preço ao chat. Para 12, `4`. Para 5, `0`.

:::hint
Depois de atender os menores, basta testar o limite superior no segundo ramo.
:::

:::hint
```python
age = 12
if age < 6:
    mc.message("0")
elif age <= 12:
    mc.message("4")
else:
    mc.message("9")
```
:::
