Um amigo escreveu um contador de pontos, mas o Python reclama: `UnboundLocalError`.

```python
score = 0


def add(points):
    score += points


add(5)
```

Dentro da função, `score` é outra variável, local, e ainda está vazia. Faça a função receber o placar antigo e **devolver** o novo: `add(score, points)`.

Some 5, depois 10, e mande o placar para o chat.

:::hint
Guarde a resposta da função: `score = add(score, 5)`. Se você só chamar `add(score, 5)`, o placar novo se perde.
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
