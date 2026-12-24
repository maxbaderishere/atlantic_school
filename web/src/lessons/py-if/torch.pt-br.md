**Dados** Restam 2 tochas na mina. Se houver menos de três, envie `SOS` ao chat. Caso contrário, envie `OK`.

**Resultado** Espere `SOS`. Confira se a resposta muda com três tochas.

:::hint
Com três tochas já não há motivo para alarme.
:::

:::hint
```python
torches = 2
if torches < 3:
    mc.message("SOS")
else:
    mc.message("OK")
```
:::
