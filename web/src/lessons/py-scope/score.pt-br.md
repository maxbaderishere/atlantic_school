**Dados**

O placar começa em zero. Dentro de `add(points)`, usar `score += points` causa `UnboundLocalError`. Reescreva como `add(score, points)`. Some 5 e depois 10.

**Resultado**

O placar final no chat é 15.

:::hint
A variável local precisa de valor inicial. Receba pelo parâmetro, devolva a soma e atualize o placar externo após cada chamada.
:::

:::hint
```python
def add(score, points):
    return score + points


score = 0
score = add(score, 5)
score = add(score, 10)
mc.message(f"Placar: {score}")
```
:::
