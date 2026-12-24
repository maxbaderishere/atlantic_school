**Dados** O vento está a 23 m/s. A partir de 10 m/s use casaco, de 20 procure uma casa, de 30 procure um abrigo subterrâneo. Abaixo de 10, vá passear.

**Resultado** Mande um único conselho ao chat entre `WALK`, `COAT`, `HOUSE` e `BUNKER`. Para 23, use `HOUSE`.

:::hint
Comece pelo maior limite.
:::

:::hint
```python
wind = 23
if wind >= 30:
    mc.message("BUNKER")
elif wind >= 20:
    mc.message("HOUSE")
elif wind >= 10:
    mc.message("COAT")
else:
    mc.message("WALK")
```
:::
