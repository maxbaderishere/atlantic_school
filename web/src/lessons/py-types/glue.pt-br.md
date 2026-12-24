**Dados**

`mc.get_xp()` devolve o seu nível no jogo como número.

**Resultado**

Envie ao chat um rótulo e o nível. Por exemplo, no nível 7 sai `XP 7`.

:::hint
Aplique `str` ao número antes de juntar com o texto. Deixe o espaço dentro das aspas.
:::

:::hint
```python
level = mc.get_xp()
mc.message("XP " + str(level))
```
:::
