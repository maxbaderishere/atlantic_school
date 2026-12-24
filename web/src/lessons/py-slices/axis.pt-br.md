**Dados**

`s = "X=-12,Z=4"`

**Resultado**

Extraia X com o sinal. Envie `-12` no chat.

:::hint
Localize os índices do sinal e da vírgula.
:::

:::hint
```python
s = "X=-12,Z=4"
mc.message(s[2:5])
```
:::
