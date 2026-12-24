**Dados** O teste errado `key == "sun" or "moon"` aceita até `key = "star"`. Corrija o teste. Só valem `"sun"` e `"moon"`.

**Resultado** Em caso de recusa, envie `DENIED` ao chat, senão `OK`. Para `"star"`, espere `DENIED`.

:::hint
À direita de `or` deve haver uma comparação. Um texto não vazio sempre libera a passagem.
:::

:::hint
```python
key = "star"
if key == "sun" or key == "moon":
    mc.message("OK")
else:
    mc.message("DENIED")
```
:::
