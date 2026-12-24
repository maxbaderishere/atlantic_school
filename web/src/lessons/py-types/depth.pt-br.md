**Dados**

Um mergulhador desceu mais 0.75 bloco além da profundidade informada no console. Digite `2.5`.

**Resultado**

Envie ao chat apenas a nova profundidade, `3.25`. Para `1.5` a resposta é `2.25`.

:::hint
`float` reconhece o ponto decimal na string.
:::

:::hint
```python
depth = float(input())
mc.message(depth + 0.75)
```
:::
