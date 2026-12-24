**Dados** O lobo está perto (`near = True`), mas faltam ossos (`bones = 0`). Se estiver longe, procure o lobo. Se estiver perto, verifique os ossos.

**Resultado** No chat, `FIND` para procurar, `FEED` para alimentar ou `BONE?` se faltar osso. Espere `BONE?`.

:::hint
A falta de ossos só importa perto do lobo.
:::

:::hint
```python
near = True
bones = 0
if near:
    if bones > 0:
        mc.message("FEED")
    else:
        mc.message("BONE?")
else:
    mc.message("FIND")
```
:::
