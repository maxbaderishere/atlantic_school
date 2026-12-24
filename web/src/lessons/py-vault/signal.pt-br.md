**Dados** Use `left = True` e `right = False` para as placas. O elevador deve funcionar somente com uma placa pressionada.

**Resultado** Em (0, 0, −7) use `glowstone` se permitido ou `obsidian` se negado. Espere pedra luminosa. Teste também as duas placas pressionadas.

:::hint
Com exatamente uma placa pressionada, os dois valores lógicos são diferentes.
:::

:::hint
```python
left = True
right = False
one = left != right
if one:
    block = "glowstone"
else:
    block = "obsidian"
mc.place(0, 0, -7, block)
```
:::
