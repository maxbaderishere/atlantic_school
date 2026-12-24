**Dados** Pontos `[7, 12, 4, 9]`.

**Resultado** Ordene do maior para o menor e envie as três melhores pontuações ao chat uma por vez. Serão 12, 9 e 7.

:::hint
Use `reverse=True` em `sorted` e depois tire uma fatia.
:::

:::hint
```python
scores = [7, 12, 4, 9]
top = sorted(scores, reverse=True)
for score in top[:3]:
    mc.message(score)
```
:::
