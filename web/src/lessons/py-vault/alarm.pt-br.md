**Dados** O alarme do cofre está ligado (`armed = True`). Leia `mc.get_block(0, 0, -3)`. Para verificar, deixe a posição vazia. O sensor nota a falta de `gold_block`.

**Resultado** Se faltar ouro com alarme ativo, ponha `red_wool` em (1, 0, −3) e envie `ALARM` ao chat. Caso contrário, use `lime_wool` e `OK`. Espere vermelho e alarme.

:::hint
Guarde a falta do ouro em `missing`. Ative o alerta só quando os dois testes forem verdadeiros.
:::

:::hint
```python
armed = True
b = mc.get_block(0, 0, -3)
missing = b != "gold_block"
if armed and missing:
    mc.place(1, 0, -3, "red_wool")
    mc.message("ALARM")
else:
    mc.place(1, 0, -3, "lime_wool")
    mc.message("OK")
```
:::
