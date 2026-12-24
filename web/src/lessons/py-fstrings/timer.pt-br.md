**Dados**

`s = 187`

**Resultado**

Converta em minutos e segundos com dois dígitos cada. Envie `03:07` no chat.

:::hint
Use `// 60` e `% 60`.
:::

:::hint
```python
s = 187
text = f"{s//60:02}:{s%60:02}"
mc.message(text)
```
:::
