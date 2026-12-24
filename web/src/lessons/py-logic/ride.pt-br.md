**Dados** A pessoa tem ingresso (`ticket = True`), mas não passe (`card = False`). Mede 125 cm. Precisa de ingresso ou passe e, em qualquer caso, altura mínima de 130 cm.

**Resultado** No chat, `YES` ou `NO`. Espere `NO`. Repita com altura 130.

:::hint
Agrupe os dois documentos entre parênteses.
:::

:::hint
```python
ticket = True
card = False
h = 125
if (ticket or card) and h >= 130:
    mc.message("YES")
else:
    mc.message("NO")
```
:::
