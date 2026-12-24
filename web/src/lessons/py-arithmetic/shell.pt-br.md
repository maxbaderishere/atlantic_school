**Dados**

Um cubo maciço de pedra tem aresta 5. Retire o miolo, deixando paredes, base e teto de um bloco de espessura.

**Resultado**

Envie ao chat só a quantidade de blocos que restaram, `98`.

:::hint
Subtraia do volume externo o volume interno. A aresta interna perde um bloco em cada ponta.
:::

:::hint
```python
side = 5
inner = side - 2
mc.message(side ** 3 - inner ** 3)
```
:::
