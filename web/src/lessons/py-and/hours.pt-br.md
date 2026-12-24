**Dados** A biblioteca abre às 9 e às 18 já está fechada. Agora são 18 horas.

**Resultado** Envie `OPEN` ou `CLOSED` ao chat. Para 18, espere `CLOSED`. Para 9, `OPEN`.

:::hint
Use sinais diferentes nos limites esquerdo e direito.
:::

:::hint
```python
hour = 18
if 9 <= hour < 18:
    mc.message("OPEN")
else:
    mc.message("CLOSED")
```
:::
