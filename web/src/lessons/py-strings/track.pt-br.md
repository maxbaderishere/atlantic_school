**Dados**

`".X..XX.X"`

**Resultado**

Conte as marcas X com um laço. Envie `4` no chat.

:::hint
Aumente o contador só ao encontrar X.
:::

:::hint
```python
hits = 0
for mark in ".X..XX.X":
    if mark == "X":
        hits += 1
mc.message(hits)
```
:::
