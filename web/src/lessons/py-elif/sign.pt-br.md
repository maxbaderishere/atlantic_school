**Dados** Digite uma altura inteira em relação ao mar. Para a verificação, digite `5`.

**Resultado** No chat, `UP` para 5, `SEA` para zero e `DOWN` para −2. Qualquer valor positivo dá `UP` e negativo dá `DOWN`.

:::hint
Você pode deixar o zero para o `else`.
:::

:::hint
```python
h = int(input())
if h > 0:
    mc.message("UP")
elif h < 0:
    mc.message("DOWN")
else:
    mc.message("SEA")
```
:::
