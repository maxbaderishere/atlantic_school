**Dados** Tempo ruim (`clear = False`), há combustível (`fuel = 8`) e um chamado (`sos = True`). O voo normal exige céu limpo e 5 unidades de combustível. Em SOS bastam 3 em qualquer tempo.

**Resultado** Envie `FLY` ao chat se puder voar ou `LAND` se não puder. Espere `FLY`.

:::hint
Junte dois pares de condições diferentes com `or`.
:::

:::hint
```python
clear = False
fuel = 8
sos = True
if ((clear and fuel >= 5)
        or (sos and fuel >= 3)):
    mc.message("FLY")
else:
    mc.message("LAND")
```
:::
