**Dados**

`s = "EASTWEST"`

**Resultado**

Troque as metades de lugar. Calcule o meio pelo tamanho. Envie `WESTEAST` no chat.

:::hint
Use o mesmo índice como fim e início.
:::

:::hint
```python
s = "EASTWEST"
mid = len(s) // 2
mc.message(s[mid:] + s[:mid])
```
:::
