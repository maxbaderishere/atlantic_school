**Dados**

`s = "ABCD"`

**Resultado**

Mova o primeiro guarda para o fim da fila. Envie `BCDA` no chat.

:::hint
Junte a cauda à primeira letra.
:::

:::hint
```python
s = "ABCD"
mc.message(s[1:] + s[0])
```
:::
